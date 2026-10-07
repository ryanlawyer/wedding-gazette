const FORM = 'application/x-www-form-urlencoded'
/** Sign-in and token requests are a few hundred bytes; anything near this is not a real client. */
export const MAX_FORM_BYTES = 8 * 1024

export type FormResult = { ok: true; form: URLSearchParams } | { ok: false; reason: 'type' | 'size' }

/** Reads a urlencoded body, stopping as soon as it passes the limit instead of buffering all of it. */
export async function readForm(req: Request, maxBytes = MAX_FORM_BYTES): Promise<FormResult> {
  if (!(req.headers.get('content-type') ?? '').includes(FORM)) return { ok: false, reason: 'type' }
  if (Number(req.headers.get('content-length') ?? 0) > maxBytes) return { ok: false, reason: 'size' }
  const reader = req.body?.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (let chunk = await reader?.read(); chunk && !chunk.done; chunk = await reader?.read()) {
    total += chunk.value.byteLength
    if (total > maxBytes) {
      await reader?.cancel()
      return { ok: false, reason: 'size' }
    }
    chunks.push(chunk.value)
  }
  return { ok: true, form: new URLSearchParams(new TextDecoder().decode(Buffer.concat(chunks))) }
}
