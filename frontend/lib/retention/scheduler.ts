/** Runs the clean-up once a day. */
import { logError } from "../utils/error-handling"
import { purgeExpiredPersonalData, type RetentionResult } from "./purge"

export const RETENTION_INTERVAL_MS = 6 * 60 * 60 * 1000

type SchedulerDeps = {
  run?: (_now: Date) => Promise<RetentionResult>
  now?: () => Date
  setInterval?: (_fn: () => void, _ms: number) => ReturnType<typeof setInterval>
  clearInterval?: (_timer: ReturnType<typeof setInterval>) => void
}

/**
 * Runs the job once at start and then every 6 hours. Started from
 * instrumentation.ts in the Node.js runtime. Several instances may run it at
 * the same time; deleteMany with a fixed cutoff is safe to repeat.
 */
export const startRetentionScheduler = (deps: SchedulerDeps = {}) => {
  const run = deps.run ?? ((now: Date) => purgeExpiredPersonalData(now))
  const now = deps.now ?? (() => new Date())
  const schedule = deps.setInterval ?? setInterval
  const cancel = deps.clearInterval ?? clearInterval

  const tick = () => {
    run(now()).catch((error) => logError("[VectoBeat] Retention job failed:", error))
  }
  tick()
  const timer = schedule(tick, RETENTION_INTERVAL_MS)
  // Do not keep a process alive just for this job (tests, shutdown).
  ;(timer as { unref?: () => void }).unref?.()
  return () => cancel(timer as NodeJS.Timeout)
}
