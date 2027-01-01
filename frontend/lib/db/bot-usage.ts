/** Totals of the bot since the beginning. */
import { Prisma } from "@prisma/client"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

export type BotUsageTotalsRecord = {
  totalStreams: number
  commandsTotal: number
  incidentsTotal: number
  updatedAt: string | null
}

type BotUsageTotalsInput = {
  totalStreams?: number | null
  commandsTotal?: number | null
  incidentsTotal?: number | null
}

const USAGE_TOTALS_KEY = "usage_totals"

const mapUsageTotals = (record: any): BotUsageTotalsRecord => ({
  totalStreams: record?.totalStreams ?? 0,
  commandsTotal: record?.commandsTotal ?? 0,
  incidentsTotal: record?.incidentsTotal ?? 0,
  updatedAt: record?.updatedAt?.toISOString?.() ?? null,
})

const normalizeUsageValue = (value: number | null | undefined) => {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return null
  }
  if (value < 0) {
    return 0
  }
  return Math.trunc(value)
}

export const getBotUsageTotals = async (): Promise<BotUsageTotalsRecord> => {
  try {
    const db = getPool()
    if (!db) {
      return mapUsageTotals(null)
    }
    const record = await db.botUsageTotals.findUnique({ where: { key: USAGE_TOTALS_KEY } })
    return mapUsageTotals(record)
  } catch (error) {
    logDbError("[VectoBeat] Failed to load bot usage totals:", error)
    return mapUsageTotals(null)
  }
}

export const upsertBotUsageTotals = async (input: BotUsageTotalsInput): Promise<BotUsageTotalsRecord> => {
  try {
    const db = getPool()
    if (!db) {
      return mapUsageTotals(null)
    }

    const desiredStreams = normalizeUsageValue(input.totalStreams ?? null)
    const desiredCommands = normalizeUsageValue(input.commandsTotal ?? null)
    const desiredIncidents = normalizeUsageValue(input.incidentsTotal ?? null)

    if (desiredStreams === null && desiredCommands === null && desiredIncidents === null) {
      const existing = await db.botUsageTotals.findUnique({ where: { key: USAGE_TOTALS_KEY } })
      return mapUsageTotals(existing)
    }

    const updateData: Prisma.BotUsageTotalsUpdateInput = {}
    if (desiredStreams !== null) {
      updateData.totalStreams = desiredStreams
    }
    if (desiredCommands !== null) {
      updateData.commandsTotal = desiredCommands
    }
    if (desiredIncidents !== null) {
      updateData.incidentsTotal = desiredIncidents
    }

    const record = await db.botUsageTotals.upsert({
      where: { key: USAGE_TOTALS_KEY },
      update: updateData,
      create: {
        key: USAGE_TOTALS_KEY,
        totalStreams: desiredStreams ?? 0,
        commandsTotal: desiredCommands ?? 0,
        incidentsTotal: desiredIncidents ?? 0,
      },
    })

    return mapUsageTotals(record)
  } catch (error) {
    logDbError("[VectoBeat] Failed to upsert bot usage totals:", error)
    return mapUsageTotals(null)
  }
}
