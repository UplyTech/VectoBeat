/** Accounts that belong to a person. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"
import { asJsonObject } from "./json"

export interface LinkedAccount {
  id: string
  provider: string
  handle: string
  metadata: Record<string, any> | null
  createdAt: string
}

export const getLinkedAccounts = async (discordId: string): Promise<LinkedAccount[]> => {
  try {
    const db = getPool()
    if (!db) {
      return []
    }

    const accounts = await db.userLinkedAccount.findMany({
      where: { discordId },
      orderBy: { createdAt: "desc" },
    })

    return accounts.map((row) => ({
      id: row.id,
      provider: row.provider,
      handle: row.handle,
      metadata: (asJsonObject<Record<string, any>>(row.metadata) as Record<string, any>) || {},
      createdAt: row.createdAt.toISOString(),
    }))
  } catch (error) {
    logDbError("[VectoBeat] Failed to load linked accounts:", error)
    return []
  }
}

export const addLinkedAccount = async (
  discordId: string,
  provider: string,
  handle: string,
  metadata?: Record<string, any>,
): Promise<void> => {
  try {
    const db = getPool()
    if (!db) {
      return
    }

    await db.userLinkedAccount.create({
      data: {
        discordId,
        provider,
        handle,
        metadata: metadata ?? {},
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to add linked account:", error)
  }
}

export const removeLinkedAccount = async (discordId: string, accountId: string): Promise<void> => {
  try {
    const db = getPool()
    if (!db) {
      return
    }

    await db.userLinkedAccount.deleteMany({
      where: { discordId, id: accountId },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to remove linked account:", error)
  }
}
