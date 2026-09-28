import { servePhoto } from '@/photos/serve'

export const runtime = 'nodejs'

export async function GET(_req: Request, { params }: { params: Promise<{ id: string; photoId: string; variant: string }> }) {
  const { id, photoId, variant } = await params
  return servePhoto(id, photoId, variant)
}
