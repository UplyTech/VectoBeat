/**
 * The email Discord returns for a user counts only when Discord has verified
 * it (`verified: true` on /users/@me). The stored profile email is used as
 * proof of ownership (support tickets, billing), so an unverified address is
 * never stored.
 */
export const verifiedDiscordEmail = (user: { email?: unknown; verified?: unknown } | null | undefined) => {
  if (!user || user.verified !== true) return null
  if (typeof user.email !== "string") return null
  const email = user.email.trim()
  return email ? email : null
}
