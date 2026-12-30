/** Plans given out by UplyTech stand in `subscriptions` under this ID, one per server. Everything else there is VectoBeat's own. */
export const GRANT_PREFIX = "uplytech_"
export const grantId = (guildId: string) => `${GRANT_PREFIX}${guildId}`
export const isGrant = (id: unknown) => typeof id === "string" && id.startsWith(GRANT_PREFIX)
