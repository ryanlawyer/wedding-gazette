import { handlePhotoUpload } from '@/mcp/photoUpload'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** One-time photo upload for the Claude connector. Its own auth: the single-use token from create_photo_upload. */
export const POST = handlePhotoUpload
