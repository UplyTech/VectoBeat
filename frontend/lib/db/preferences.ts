/** Choices of a person for the website. */
import { logError as logDbError } from "../utils/error-handling"
import { getPool } from "./shared"

export interface UserPreferences {
  emailUpdates: boolean
  productUpdates: boolean
  weeklyDigest: boolean
  smsAlerts: boolean
  preferredLanguage: string
  fullName?: string | null
  birthDate?: string | null
  addressCountry?: string | null
  addressState?: string | null
  addressCity?: string | null
  addressStreet?: string | null
  addressHouseNumber?: string | null
  addressPostalCode?: string | null
}

const mapPreferences = (row: any): UserPreferences => ({
  emailUpdates: row.emailUpdates ?? true,
  productUpdates: row.productUpdates ?? true,
  weeklyDigest: row.weeklyDigest ?? false,
  smsAlerts: row.smsAlerts ?? false,
  preferredLanguage: row.preferredLanguage || "",
  fullName: row.fullName ?? row.full_name ?? null,
  birthDate: row.birthDate ?? row.birth_date ?? null,
  addressCountry: row.addressCountry ?? row.address_country ?? null,
  addressState: row.addressState ?? row.address_state ?? null,
  addressCity: row.addressCity ?? row.address_city ?? null,
  addressStreet: row.addressStreet ?? row.address_street ?? null,
  addressHouseNumber: row.addressHouseNumber ?? row.address_house_number ?? null,
  addressPostalCode: row.addressPostalCode ?? row.address_postal_code ?? null,
})

export const getUserPreferences = async (discordId: string): Promise<UserPreferences> => {
  const defaults: UserPreferences = {
    emailUpdates: true,
    productUpdates: true,
    weeklyDigest: false,
    smsAlerts: false,
    preferredLanguage: "",
    fullName: null,
    birthDate: null,
    addressCountry: null,
    addressState: null,
    addressCity: null,
    addressStreet: null,
    addressHouseNumber: null,
    addressPostalCode: null,
  }

  try {
    const db = getPool()
    if (!db) {
      return defaults
    }

    const record = await db.userPreference.findUnique({
      where: { discordId },
    })

    if (!record) {
      return defaults
    }

    return mapPreferences(record)
  } catch (error) {
    logDbError("[VectoBeat] Failed to load preferences:", error)
    return defaults
  }
}

export const updateUserPreferences = async (
  discordId: string,
  updates: Partial<UserPreferences>,
): Promise<UserPreferences> => {
  const merged = { ...(await getUserPreferences(discordId)), ...updates }

  try {
    const db = getPool()
    if (!db) {
      return merged
    }

    await db.userPreference.upsert({
      where: { discordId },
      update: {
        emailUpdates: merged.emailUpdates,
        productUpdates: merged.productUpdates,
        weeklyDigest: merged.weeklyDigest,
        smsAlerts: merged.smsAlerts,
        preferredLanguage: merged.preferredLanguage,
        fullName: merged.fullName,
        birthDate: merged.birthDate,
        addressCountry: merged.addressCountry,
        addressState: merged.addressState,
        addressCity: merged.addressCity,
        addressStreet: merged.addressStreet,
        addressHouseNumber: merged.addressHouseNumber,
        addressPostalCode: merged.addressPostalCode,
      },
      create: {
        discordId,
        emailUpdates: merged.emailUpdates,
        productUpdates: merged.productUpdates,
        weeklyDigest: merged.weeklyDigest,
        smsAlerts: merged.smsAlerts,
        preferredLanguage: merged.preferredLanguage,
        fullName: merged.fullName,
        birthDate: merged.birthDate,
        addressCountry: merged.addressCountry,
        addressState: merged.addressState,
        addressCity: merged.addressCity,
        addressStreet: merged.addressStreet,
        addressHouseNumber: merged.addressHouseNumber,
        addressPostalCode: merged.addressPostalCode,
      },
    })
  } catch (error) {
    logDbError("[VectoBeat] Failed to update preferences:", error)
  }

  return merged
}
