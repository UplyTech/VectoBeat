/** What the steps of the job share. */

export type RetentionResult = {
  sitePageViews: number
  userSessions: number
  userLoginEvents: number
  staffAuditEntries: number
  contractCancellations: number
  contactMessages: number
  userInfractions: number
  banAppeals: number
  musicLearningLogs: number
  newsletterUnconfirmed: number
  planNotices: number
  subscriptions: number
  scaleAccountContacts: number
  conciergeRequests: number
  successPodRequests: number
  apiTokenEvents: number
  forumEvents: number
  communityReports: number
  dataExportRequests: number
  supportMails: number
  teamAudit: number
  translationSuggestions: number
  translators: number
  supportAccess: number
  alwaysOnRequests: number
  uplytechEvents: number
  settingHistory: number
  errors: string[]
}

export type PurgeTools = {
  db: Record<string, any>
  now: Date
  result: RetentionResult
  /** Runs one step. An error ends only this step. */
  step: (key: Exclude<keyof RetentionResult, "errors">, work: () => Promise<number>) => Promise<void>
  count: (value: { count?: number } | null | undefined) => number
}
