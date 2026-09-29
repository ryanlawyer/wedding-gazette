import type { AiConnection } from '@prisma/client'
import { prisma } from '@/data/prisma'
import type { Capability, Provider, Purpose } from './providers'

/** Public shape of a connection. Never carries the key or ciphertext. */
export interface ConnectionView {
  id: string
  provider: Provider
  label: string
  model: string
  capabilities: Capability[]
  keyLast4: string
  createdAt: string
  updatedAt: string
}

export interface SettingsView {
  writingConnectionId: string | null
  imageConnectionId: string | null
  visionConnectionId: string | null
}

const SETTINGS_ID = 'app'

const PURPOSE_FIELD: Record<Purpose, 'writingConnectionId' | 'imageConnectionId' | 'visionConnectionId'> = {
  writing: 'writingConnectionId',
  image: 'imageConnectionId',
  vision: 'visionConnectionId',
}

/** Strip secrets: the ciphertext and any decrypted key never leave the server. */
export function toView(row: AiConnection): ConnectionView {
  return {
    id: row.id,
    provider: row.provider as Provider,
    label: row.label,
    model: row.model,
    capabilities: row.capabilities as Capability[],
    keyLast4: row.keyLast4,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export async function listConnections(): Promise<ConnectionView[]> {
  const rows = await prisma.aiConnection.findMany({ orderBy: { createdAt: 'asc' } })
  return rows.map(toView)
}

/** Internal: the raw row including `keyCiphertext`. Callers must never return this from an API. */
export async function getConnectionRow(id: string): Promise<AiConnection | null> {
  return prisma.aiConnection.findUnique({ where: { id } })
}

export interface CreateConnectionInput {
  provider: Provider
  label: string
  model: string
  capability: Capability
  keyCiphertext: string
  keyLast4: string
  baseUrl?: string | null
}

export async function createConnection(input: CreateConnectionInput): Promise<ConnectionView> {
  const row = await prisma.aiConnection.create({
    data: {
      provider: input.provider,
      label: input.label,
      model: input.model,
      capabilities: [input.capability],
      keyCiphertext: input.keyCiphertext,
      keyLast4: input.keyLast4,
      baseUrl: input.baseUrl ?? null,
    },
  })
  return toView(row)
}

export interface UpdateConnectionInput {
  label?: string
  model?: string
  keyCiphertext?: string
  keyLast4?: string
}

/** Update a connection. When no ciphertext is given, the stored key is left untouched. Null when not found. */
export async function updateConnection(id: string, patch: UpdateConnectionInput): Promise<ConnectionView | null> {
  try {
    const row = await prisma.aiConnection.update({ where: { id }, data: patch })
    return toView(row)
  } catch {
    return null
  }
}

export async function deleteConnection(id: string): Promise<boolean> {
  try {
    await prisma.aiConnection.delete({ where: { id } })
    return true
  } catch {
    return false
  }
}

function toSettingsView(row: { writingConnectionId: string | null; imageConnectionId: string | null; visionConnectionId: string | null }): SettingsView {
  return {
    writingConnectionId: row.writingConnectionId,
    imageConnectionId: row.imageConnectionId,
    visionConnectionId: row.visionConnectionId,
  }
}

export async function getSettings(): Promise<SettingsView> {
  const row = await prisma.appSettings.upsert({ where: { id: SETTINGS_ID }, create: { id: SETTINGS_ID }, update: {} })
  return toSettingsView(row)
}

export async function setPick(purpose: Purpose, connectionId: string | null): Promise<SettingsView> {
  const field = PURPOSE_FIELD[purpose]
  const row = await prisma.appSettings.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID, [field]: connectionId },
    update: { [field]: connectionId },
  })
  return toSettingsView(row)
}

/** The connection chosen for writing (raw row incl. ciphertext), or null. Read-only: does not create the singleton. */
export async function getWritingConnection(): Promise<AiConnection | null> {
  const row = await prisma.appSettings.findUnique({ where: { id: SETTINGS_ID }, include: { writingConnection: true } })
  return row?.writingConnection ?? null
}

/** The connection chosen for images (raw row incl. ciphertext), or null. Read-only: does not create the singleton. */
export async function getImageConnection(): Promise<AiConnection | null> {
  const row = await prisma.appSettings.findUnique({ where: { id: SETTINGS_ID }, include: { imageConnection: true } })
  return row?.imageConnection ?? null
}

/** The connection chosen for vision (raw row incl. ciphertext), or null. Read-only: does not create the singleton. */
export async function getVisionConnection(): Promise<AiConnection | null> {
  const row = await prisma.appSettings.findUnique({ where: { id: SETTINGS_ID }, include: { visionConnection: true } })
  return row?.visionConnection ?? null
}
