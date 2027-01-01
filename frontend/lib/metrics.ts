import { getBotMetricHistory, recordAnalyticsSnapshot } from "./db"
import type { HomeMetrics, AnalyticsOverview, CombinedMetrics } from "./metrics/types"
import { buildBaseMetrics } from "./metrics/base"
import { buildHomeStats } from "./metrics/home"
import { generateAnalytics } from "./metrics/analytics"

export type { SummaryStat, HomeMetrics, AnalyticsOverview, CombinedMetrics } from "./metrics/types"
export { stripQuery, toPublicAnalytics, toPublicHomeMetrics, toPublicCombined } from "./metrics/public"

export const getHomeMetrics = async (): Promise<HomeMetrics> => {
  const [base, botHistory] = await Promise.all([buildBaseMetrics(), getBotMetricHistory(60)])
  const snapshot = buildHomeStats(base, botHistory)
  void recordAnalyticsSnapshot(snapshot)
  return snapshot
}

export const getAnalyticsOverview = async (): Promise<AnalyticsOverview> => {
  const [base, botHistory] = await Promise.all([buildBaseMetrics(), getBotMetricHistory(60)])
  const snapshot = generateAnalytics(base, botHistory)
  void recordAnalyticsSnapshot(snapshot)
  return snapshot
}

export const getAllMetrics = async (): Promise<CombinedMetrics> => {
  const [base, botHistory] = await Promise.all([buildBaseMetrics(), getBotMetricHistory(60)])
  const home = buildHomeStats(base, botHistory)
  const analytics = generateAnalytics(base, botHistory)
  void recordAnalyticsSnapshot(home)
  void recordAnalyticsSnapshot(analytics)
  return { home, analytics }
}
