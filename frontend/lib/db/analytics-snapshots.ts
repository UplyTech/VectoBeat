/** Stored numbers of the statistics. */
import { logError as logDbError } from "../utils/error-handling"
import type { AnalyticsOverview, HomeMetrics } from "../metrics"
import { getPool } from "./shared"

export const recordAnalyticsSnapshot = async (payload: AnalyticsOverview | HomeMetrics) => {
  try {
    const db = getPool()
    if (!db) return
    await db.analyticsSnapshot.create({
      data: { payload },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to persist analytics snapshot:", error)
  }
}
