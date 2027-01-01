import type { Instrumentation } from "next"

/**
 * Next.js calls register() once per server instance at start. It starts the
 * deletion job for the periods in the privacy policy (lib/retention.ts).
 * RETENTION_JOBS_DISABLED=true switches it off, e.g. for a read-only replica.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  if (process.env.NEXT_PHASE === "phase-production-build") return
  if (process.env.NODE_ENV === "test") return
  // Before anything reads a setting (docs/settings.md).
  const { startSettings } = await import("./lib/settings/sync")
  await startSettings()
  const { startLicence } = await import("./lib/license/service")
  await startLicence()
  const { reportShortKeys } = await import("./lib/key-check")
  reportShortKeys()
  if (process.env.RETENTION_JOBS_DISABLED === "true") return
  // First of all, so that errors of everything below are reported. Does nothing without SENTRY_DSN.
  const { startErrorReports } = await import("./lib/error-sentry")
  await startErrorReports().catch((error) => console.error("[VectoBeat] Error reports not started:", error))
  // Once per start, for accounts that have not signed in since the form or the key changed.
  const { startTwoFactorReseal } = await import("./lib/two-factor-reseal")
  startTwoFactorReseal()
  const { startRetentionScheduler } = await import("./lib/retention")
  startRetentionScheduler()
  // Hourly support digest of cancellations without single copy (review N1).
  const { startSupportDigest } = await import("./lib/contract-cancellation")
  startSupportDigest()
  // One mail to everybody who asked for it, once PAYMENTS_ENABLED is on.
  const { startPlanNotices } = await import("./lib/plan-notice")
  startPlanNotices()
  // The next article of the plan, every minute, and on Fridays the mail about the new ones.
  const { startBlogPlan } = await import("./lib/blog/weekly")
  startBlogPlan()
  const { startMeasuring } = await import("./lib/site-numbers")
  startMeasuring()
  // Answers to our support mails, every five minutes. Does nothing without SUPPORT_IMAP_*.
  const { startMailboxSync } = await import("./lib/team/mailbox")
  startMailboxSync()
  // Push messages and the alarm for the team when the bot is away or back. Does nothing without PUSH_VAPID_* and TEAM_ALERT_*.
  const { startBotWatch } = await import("./lib/push/bot-watch")
  startBotWatch()
  // Ends plans that UplyTech has given for a time. Events and company data only with UPLYTECH_ENABLED (docs/uplytech-api.md).
  const { startUplytech } = await import("./lib/uplytech/start")
  startUplytech()
}

/** Errors of pages and routes that nobody caught. Only the pattern of the route goes along, not the address. */
export const onRequestError: Instrumentation.onRequestError = async (error, _request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { reportError } = await import("./lib/error-report")
  reportError(error, { route: context.routePath })
}
