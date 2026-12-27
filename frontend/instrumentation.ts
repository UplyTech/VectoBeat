/**
 * Next.js calls register() once per server instance at start. It starts the
 * deletion job for the periods in the privacy policy (lib/retention.ts).
 * RETENTION_JOBS_DISABLED=true switches it off, e.g. for a read-only replica.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  if (process.env.NEXT_PHASE === "phase-production-build") return
  if (process.env.NODE_ENV === "test" || process.env.RETENTION_JOBS_DISABLED === "true") return
  const { startRetentionScheduler } = await import("./lib/retention")
  startRetentionScheduler()
  // Hourly support digest of cancellations without single copy (review N1).
  const { startSupportDigest } = await import("./lib/contract-cancellation")
  startSupportDigest()
  // One mail to everybody who asked for it, once PAYMENTS_ENABLED is on.
  const { startPlanNotices } = await import("./lib/plan-notice")
  startPlanNotices()
  const { startMeasuring } = await import("./lib/site-numbers")
  startMeasuring()
}
