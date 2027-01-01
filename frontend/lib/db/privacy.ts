/** What others may see of a person. */
import { changed } from "../site-cache"
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

interface UserPrivacySettings {
  profilePublic: boolean
  searchVisibility: boolean
  analyticsOptIn: boolean
  // When the stored row was last written (ISO string), null without a row. The
  // cookie banner compares it with its local decision so the newer one wins.
  updatedAt: string | null
}

type UserPrivacyUpdate = Partial<Omit<UserPrivacySettings, "updatedAt">>

const privacyDefaults: UserPrivacySettings = {
  profilePublic: false,
  searchVisibility: true,
  analyticsOptIn: false,
  updatedAt: null,
}

export const getUserPrivacy = async (discordId: string): Promise<UserPrivacySettings> => {
  try {
    const db = getPool()
    if (!db) {
      return privacyDefaults
    }

    const row = await db.userPrivacy.findUnique({
      where: { discordId },
    })

    if (!row) {
      return privacyDefaults
    }

    return {
      profilePublic: row.profilePublic ?? privacyDefaults.profilePublic,
      searchVisibility: row.searchVisibility ?? privacyDefaults.searchVisibility,
      analyticsOptIn: row.analyticsOptIn ?? privacyDefaults.analyticsOptIn,
      updatedAt: row.updatedAt ? row.updatedAt.toISOString() : null,
    }
  } catch (error) {
    logDbError("[VectoBeat] Failed to load privacy settings:", error)
    return privacyDefaults
  }
}

export const updateUserPrivacy = async (
  discordId: string,
  updates: UserPrivacyUpdate,
): Promise<UserPrivacySettings> => {
  const merged: UserPrivacySettings = { ...(await getUserPrivacy(discordId)), ...updates }

  // A consent decision must not look saved when it was not, so both "no
  // database" and a failed write throw instead of returning the merged values.
  const db = getPool()
  if (!db) {
    throw new PrivacyNotSavedError("database unavailable")
  }

  try {
    const row = await db.userPrivacy.upsert({
      where: { discordId },
      update: {
        profilePublic: merged.profilePublic,
        searchVisibility: merged.searchVisibility,
        analyticsOptIn: merged.analyticsOptIn,
      },
      create: {
        discordId,
        profilePublic: merged.profilePublic,
        searchVisibility: merged.searchVisibility,
        analyticsOptIn: merged.analyticsOptIn,
      },
    })
    changed("profiles", "forum", "community")
    merged.updatedAt = row.updatedAt ? row.updatedAt.toISOString() : merged.updatedAt
  } catch (error) {
    logDbError("[VectoBeat] Failed to update privacy settings:", error)
    throw new PrivacyNotSavedError("write failed")
  }

  return merged
}

export class PrivacyNotSavedError extends Error {
  constructor(reason: string) {
    super(`Privacy settings were not saved: ${reason}`)
    this.name = "PrivacyNotSavedError"
  }
}
