import { prisma } from '@/data/prisma'

export const dynamic = 'force-dynamic'

/** Render health check: the app is up and the database answers. */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`
    return Response.json({ ok: true })
  } catch {
    return Response.json({ ok: false }, { status: 503 })
  }
}
