import { randomUUID } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import { prisma } from '@/data/prisma'
import { storage, type Storage } from '@/photos/storage'

/** How many exported PDFs (snapshot row + file) a paper keeps. Older ones are deleted after each export. */
export const EXPORTS_KEPT = 5

/** Delete the paper's exports beyond the newest `keep`. The export named `keepId` is never touched. */
export async function pruneExports(publicationId: string, keepId: string, store: Storage = storage(), keep = EXPORTS_KEPT): Promise<void> {
  // Rows left by older failed exports have no PDF; they are not exports and must not take a slot.
  await prisma.publicationSnapshot.deleteMany({ where: { publicationId, pdfKey: null } })
  const stale = await prisma.publicationSnapshot.findMany({
    where: { publicationId, id: { not: keepId } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    skip: keep - 1,
    select: { id: true, pdfKey: true },
  })
  for (const snap of stale) {
    try {
      if (snap.pdfKey) await store.remove(snap.pdfKey)
      await prisma.publicationSnapshot.delete({ where: { id: snap.id } })
    } catch (err) {
      console.error(`Could not delete old export ${snap.id}`, err)
    }
  }
}

/**
 * Store an exported PDF and the snapshot of the paper it was made from, then trim old exports.
 * The file is written first, so a failed write leaves no snapshot row. Trimming never fails the export.
 */
export async function saveExport(publicationId: string, snapshotJson: unknown, pdf: Buffer, store: Storage = storage()): Promise<string> {
  const id = randomUUID()
  const key = `${publicationId}/exports/${id}.pdf`
  try {
    await store.put(key, pdf)
    await prisma.publicationSnapshot.create({
      data: { id, publicationId, label: `PDF ${new Date().toISOString()}`, json: snapshotJson as Prisma.InputJsonValue, pdfKey: key },
    })
  } catch (err) {
    await store.remove(key).catch(() => undefined)
    throw err
  }
  await pruneExports(publicationId, id, store).catch((err) => console.error('Could not prune old exports', err))
  return id
}
