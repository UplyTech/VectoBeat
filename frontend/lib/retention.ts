/**
 * Deletion periods from the privacy policy (lib/legal/privacy.ts), enforced
 * by a job. Change a period here and in the policy text together; the test
 * tests/retention-purge.test.ts and tests/legal-texts.test.ts check both.
 *
 * The job follows the pattern of purgeExpiredQueueSnapshots in lib/db.ts:
 * one deleteMany per table, errors are logged and do not stop the others.
 */
export { RETENTION, SESSION_COOKIE_DAYS, isContractRelatedTicket, yearEndCutoff, LIVE_SUBSCRIPTION_STATUSES } from "./retention/periods"
export { purgeExpiredPersonalData } from "./retention/purge"
export type { RetentionResult } from "./retention/purge"
export { RETENTION_INTERVAL_MS, startRetentionScheduler } from "./retention/scheduler"
