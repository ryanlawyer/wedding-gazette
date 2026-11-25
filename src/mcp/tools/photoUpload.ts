import { env } from '@/config/env'
import { photoPatchSchema } from '@/domain/contentSchema'
import { issueUploadToken, UPLOAD_PATH } from '../photoUpload'
import { defineTool, ToolError } from './define'
import { paperIdArg, requirePaper } from './paperOps'

/** The app's public origin: PUBLIC_URL, or in development INTERNAL_URL / localhost:3000. Never a request Host header. */
function publicOrigin(): string {
  const e = env()
  const base = e.PUBLIC_URL ?? (e.NODE_ENV !== 'production' ? process.env.INTERNAL_URL || 'http://localhost:3000' : undefined)
  if (!base) throw new ToolError('Photo upload needs PUBLIC_URL set on the server. Ask the operator to set it.')
  return new URL(base).origin
}

export const createPhotoUploadTool = defineTool({
  name: 'create_photo_upload',
  title: 'Upload a photo from this computer',
  description: 'Get a one-time link to add a photo (JPEG or PNG; WebP and HEIC also work; up to 25 MB) from the operator\'s computer to the paper\'s Photobook. '
    + 'Run the returned curl command in a shell, with the real file path in place of PATH_TO_FILE. The token works once and expires in 10 minutes. '
    + 'The upload answers with the new photo and its id; then place it with place_content. Optional caption is set on the new photo.',
  inputSchema: { paperId: paperIdArg, caption: photoPatchSchema.shape.caption.optional() },
  readOnly: false,
  async run({ paperId, caption }) {
    await requirePaper(paperId)
    const secret = env().MCP_TOKEN_SECRET
    if (!secret) throw new ToolError('The connector is not configured on the server.')
    const uploadUrl = `${publicOrigin()}${UPLOAD_PATH}`
    const { token, expiresAt } = await issueUploadToken(secret, paperId, caption || undefined)
    const curl = `curl -sS -X POST -H "Authorization: Bearer ${token}" -F "file=@PATH_TO_FILE" ${uploadUrl}`
    return {
      uploadUrl,
      token,
      expiresAt,
      curl,
      notes: 'On Windows PowerShell, use curl.exe (plain curl is a different command there). '
        + 'If the file has no .jpg/.png extension, add ;type=image/jpeg or ;type=image/png after the path. '
        + 'A JSON answer with success true holds the photo in data; data.id is the photo id for place_content.',
    }
  },
})
