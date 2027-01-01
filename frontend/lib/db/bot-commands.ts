/** The commands that the bot has reported. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

/** The command list as the bot last sent it, in its order. */
export const getStoredBotCommands = async (): Promise<unknown[]> => {
  try {
    const db = getPool()
    if (!db) return []
    const rows = await db.botCommand.findMany({ orderBy: { place: "asc" } })
    return rows.map((row) => row.details ?? { name: row.name, description: row.description ?? "", category: row.category, usage: row.usage ?? "" })
  } catch (error) {
    logDbError("[VectoBeat] Failed to load bot commands:", error)
    return []
  }
}

/** Replaces the stored list, so that a command the bot no longer has disappears as well. */
export const saveBotCommands = async (feed: Array<Record<string, unknown>>): Promise<boolean> => {
  try {
    const db = getPool()
    if (!db || !feed.length) return false
    const text = (value: unknown, longest = 191) => String(value ?? "").slice(0, longest)
    await db.$transaction([
      db.botCommand.deleteMany({}),
      db.botCommand.createMany({
        data: feed.map((entry, place) => ({ name: text(entry.name), description: text(entry.description), category: text(entry.category), usage: text(entry.usage), place, details: entry as Prisma.InputJsonObject })),
        skipDuplicates: true,
      }),
    ])
    return true
  } catch (error) {
    logDbError("[VectoBeat] Failed to store bot commands:", error)
    return false
  }
}
