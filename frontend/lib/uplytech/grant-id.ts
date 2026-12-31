/** Plans given out by UplyTech stand in `subscriptions` under this ID, one per server. Everything else there is VectoBeat's own. */
export const GRANT_PREFIX = "uplytech_"
export const grantId = (guildId: string) => `${GRANT_PREFIX}${guildId}`
/** A plan without an end. The column needs a date, so it holds the last day a database can store. */
export const NO_END = new Date("9999-12-31T00:00:00.000Z")
export const hasNoEnd = (date: Date | string | null | undefined) => Boolean(date) && new Date(date as string).getUTCFullYear() >= 9999
export const isGrant = (id: unknown) => typeof id === "string" && id.startsWith(GRANT_PREFIX)
