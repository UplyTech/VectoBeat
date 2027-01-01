/** Keys for the API of a server. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { normalizeApiKeyType, unpackSecretValue, packSecretValue, API_CREDENTIAL_ACTIVE, API_CREDENTIAL_DISABLED } from "./secrets"
import { getPool } from "./shared"

export type ApiCredentialRecord = {
  id: string
  type: string
  label: string | null
  status: "active" | "disabled"
  createdBy: string | null
  metadata?: Record<string, any> | null
  createdAt: string
  deactivatedAt: string | null
  value?: string | null
}

export const getApiCredentialsByType = async (types: string[]): Promise<ApiCredentialRecord[]> => {
  const normalized = Array.from(new Set(types.map(normalizeApiKeyType).filter(Boolean)))
  if (!normalized.length) return []

  try {
    const db = getPool()
    if (!db) return []
    const rows = await db.apiCredential.findMany({
      where: { type: { in: normalized } },
      orderBy: { createdAt: "desc" },
    })
    return rows.map((row) => ({
      id: row.id,
      type: row.type,
      label: row.label ?? null,
      status: row.status === "disabled" ? "disabled" : ("active" as const),
      createdBy: row.createdBy ?? null,
      metadata: (row.metadata as Record<string, any> | null) ?? null,
      createdAt: row.createdAt.toISOString(),
      deactivatedAt: row.deactivatedAt ? row.deactivatedAt.toISOString() : null,
      value: unpackSecretValue({ encryptedValue: row.encryptedValue, iv: row.iv, authTag: row.authTag }),
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to load API credentials:", error)
    return []
  }
}

export const getActiveApiCredentialValue = async (type: string): Promise<string | null> => {
  const records = await getApiCredentialsByType([type])
  const active = records.find((record) => record.status === "active")
  return active?.value ?? null
}

export const rotateApiCredential = async (payload: {
  type: string
  value: string
  label?: string | null
  createdBy?: string | null
  metadata?: Record<string, any> | null
}): Promise<ApiCredentialRecord | null> => {
  const type = normalizeApiKeyType(payload.type)
  if (!type || !payload.value) {
    return null
  }

  const packed = packSecretValue(payload.value)
  if (!packed) return null

  try {
    const db = getPool()
    if (!db) return null

    const record = await db.$transaction(async (tx) => {
      await tx.apiCredential.updateMany({
        where: { type, status: API_CREDENTIAL_ACTIVE },
        data: { status: API_CREDENTIAL_DISABLED, deactivatedAt: new Date() },
      })
      return tx.apiCredential.create({
        data: {
          type,
          label: payload.label ?? null,
          valueHash: packed.valueHash,
          encryptedValue: packed.encryptedValue,
          iv: packed.iv,
          authTag: packed.authTag,
          status: API_CREDENTIAL_ACTIVE,
          createdBy: payload.createdBy ?? null,
          metadata: payload.metadata as Prisma.JsonObject | undefined,
        },
      })
    })

    return {
      id: record.id,
      type: record.type,
      label: record.label ?? null,
      status: record.status === "disabled" ? "disabled" : ("active" as const),
      createdBy: record.createdBy ?? null,
      metadata: (record.metadata as Record<string, any> | null) ?? null,
      createdAt: record.createdAt.toISOString(),
      deactivatedAt: record.deactivatedAt ? record.deactivatedAt.toISOString() : null,
      value: payload.value,
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to rotate API credential:", error)
    return null
  }
}
