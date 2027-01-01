/** Deletes what is old enough. */
import { getPrismaClient } from "../prisma"
import { logError } from "../utils/error-handling"
import type { RetentionResult, PurgeTools } from "./purge/steps"
import { purgeVisits } from "./purge/visits"
import { purgeSupport } from "./purge/support"
import { purgeContracts } from "./purge/contracts"
import { purgeTeamwork } from "./purge/teamwork"

export type { RetentionResult } from "./purge/steps"

type RetentionClient = Record<string, any> | null | undefined

export const purgeExpiredPersonalData = async (
  now: Date = new Date(),
  client: RetentionClient = getPrismaClient(),
): Promise<RetentionResult> => {
  const result: RetentionResult = {
    sitePageViews: 0,
    userSessions: 0,
    userLoginEvents: 0,
    staffAuditEntries: 0,
    contractCancellations: 0,
    contactMessages: 0,
    userInfractions: 0,
    banAppeals: 0,
    musicLearningLogs: 0,
    newsletterUnconfirmed: 0,
    planNotices: 0,
    subscriptions: 0,
    scaleAccountContacts: 0,
    conciergeRequests: 0,
    successPodRequests: 0,
    apiTokenEvents: 0,
    forumEvents: 0,
    communityReports: 0,
    dataExportRequests: 0,
    supportMails: 0,
    teamAudit: 0,
    translationSuggestions: 0,
    translators: 0,
    supportAccess: 0,
    alwaysOnRequests: 0,
    uplytechEvents: 0,
    settingHistory: 0,
    errors: [],
  }
  if (!client) return result
  const db = client as Record<string, any>

  const step = async (key: Exclude<keyof RetentionResult, "errors">, work: () => Promise<number>) => {
    try {
      result[key] = await work()
    } catch (error) {
      result.errors.push(key)
      logError(`[VectoBeat] Retention job failed for ${key}:`, error)
    }
  }
  const count = (value: { count?: number } | null | undefined) => value?.count ?? 0
  const tools: PurgeTools = { db, now, step, count, result }

  await purgeVisits(tools)
  await purgeSupport(tools)
  await purgeContracts(tools)
  await purgeTeamwork(tools)
  return result
}
