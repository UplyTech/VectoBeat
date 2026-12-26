/**
 * Lean, read-only lookup for the avatar proxy (security review S1): only
 * the visibility flag and the stored avatar URL, no decryption, no guild
 * data and no write (getPublicProfileBySlug may create profile settings).
 * Same slug resolution: handle first, then Discord ID or username.
 */
import { getPrismaClient } from "./prisma"
import { normalizeSlug } from "./utils/normalization"

export type AvatarSource = { avatarUrl: string | null } | { restricted: true } | null

/* eslint-disable @typescript-eslint/no-explicit-any */
type LookupClient = Record<string, any> | null | undefined

export const getPublicProfileAvatarSource = async (
  slug: string,
  client: LookupClient = getPrismaClient(),
): Promise<AvatarSource> => {
  if (!client) return null
  const db = client as Record<string, any>
  const normalized = normalizeSlug(slug)
  if (!normalized) return null

  const handleMatch = await db.userProfileSetting.findUnique({ where: { handle: normalized }, select: { discordId: true } })
  let discordId: string | null = handleMatch?.discordId ?? null
  if (!discordId) {
    const profileMatch = await db.userProfile.findFirst({
      where: { OR: [{ discordId: slug }, { username: normalized }] },
      select: { discordId: true },
    })
    discordId = profileMatch?.discordId ?? null
  }
  if (!discordId) return null

  // Same default as getUserPrivacy: without a row the profile is private.
  const privacy = await db.userPrivacy.findUnique({ where: { discordId }, select: { profilePublic: true } })
  if (!privacy?.profilePublic) return { restricted: true }

  const profile = await db.userProfile.findUnique({ where: { discordId }, select: { avatarUrl: true } })
  return { avatarUrl: profile?.avatarUrl ?? null }
}
/* eslint-enable @typescript-eslint/no-explicit-any */
