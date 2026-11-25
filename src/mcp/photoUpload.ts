import { randomUUID } from 'node:crypto'
import { jwtVerify, SignJWT } from 'jose'
import { env } from '@/config/env'
import { getRevision } from '@/data/publicationRepo'
import { fail } from '@/lib/apiResponse'
import { receivePhotoUpload } from '@/photos/upload'
import { NO_STORE } from './config'
import { consumeCode } from './tokens'

/** Ten minutes: long enough to run one curl, short enough that a leaked link is soon useless. */
export const UPLOAD_TOKEN_TTL_SECONDS = 10 * 60
export const UPLOAD_PATH = '/api/mcp/photo-upload'
/** Its own audience and `use`, so an upload token is never an access, refresh or code token, and none of those is an upload token. */
const AUDIENCE = 'gazette:photo-upload'
const USE = 'photo-upload'

const key = (secret: string) => new TextEncoder().encode(secret)
/**
 * Random per server process. Spent ids live in memory, so a restart forgets them; tokens from before the
 * restart carry another boot id and are refused, which keeps every token single use.
 * Kept on globalThis: the MCP route (issues) and the upload route (reads) may be separate bundles in one process.
 */
const boot = globalThis as typeof globalThis & { __gazetteUploadBootId?: string }
const BOOT_ID = (boot.__gazetteUploadBootId ??= randomUUID())

export interface UploadGrant {
  paperId: string
  caption?: string
  jti: string
  expSeconds: number
}

/** A signed, single-use upload token bound to one paper. Nothing is stored until it is used. */
export async function issueUploadToken(secret: string, paperId: string, caption?: string, nowMs = Date.now()): Promise<{ token: string; expiresAt: string }> {
  const iat = Math.floor(nowMs / 1000)
  const exp = iat + UPLOAD_TOKEN_TTL_SECONDS
  const token = await new SignJWT({ use: USE, pid: paperId, bid: BOOT_ID, ...(caption ? { cap: caption } : {}) })
    .setProtectedHeader({ alg: 'HS256' })
    .setJti(randomUUID())
    .setAudience(AUDIENCE)
    .setIssuedAt(iat).setExpirationTime(exp)
    .sign(key(secret))
  return { token, expiresAt: new Date(exp * 1000).toISOString() }
}

export async function readUploadToken(secret: string, token: string, nowMs = Date.now()): Promise<UploadGrant | null> {
  try {
    const { payload } = await jwtVerify(token, key(secret), { algorithms: ['HS256'], audience: AUDIENCE, currentDate: new Date(nowMs) })
    const { use, pid, bid, cap, jti, exp } = payload
    if (use !== USE || bid !== BOOT_ID || typeof pid !== 'string' || !jti || !exp) return null
    return { paperId: pid, caption: typeof cap === 'string' ? cap : undefined, jti, expSeconds: exp }
  } catch {
    return null
  }
}

const refused = (msg: string, status: number) => fail(msg, status, NO_STORE)
const INVALID = 'This upload token is not valid or has expired. Call create_photo_upload for a new one.'

/**
 * POST /api/mcp/photo-upload with `Authorization: Bearer <upload token>` and a multipart `file`.
 * The token is spent on first use (even if the file is then refused), so a link works once.
 * The token rides in a header, not the URL, so it does not land in request logs.
 */
export async function handlePhotoUpload(req: Request): Promise<Response> {
  const secret = env().MCP_TOKEN_SECRET
  if (!secret) return refused('The connector is not configured.', 503)
  const match = /^Bearer (\S+)$/i.exec(req.headers.get('authorization') ?? '')
  const grant = match ? await readUploadToken(secret, match[1]) : null
  if (!grant) return refused(INVALID, 401)
  if (!consumeCode(grant.jti, grant.expSeconds)) return refused('This upload token was already used. Call create_photo_upload for a new one.', 401)
  if ((await getRevision(grant.paperId)) === null) return refused('That paper no longer exists.', 404)
  return receivePhotoUpload(req, grant.paperId, grant.caption ? { caption: grant.caption } : {})
}
