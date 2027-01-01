/** What counts before the answer arrives. */

export const PREFERENCE_DEFAULTS = {
  preferredLanguage: "",
  fullName: "",
  birthDate: "",
  addressCountry: "",
  addressState: "",
  addressCity: "",
  addressStreet: "",
  addressHouseNumber: "",
  addressPostalCode: "",
}

export const NOTIFICATION_DEFAULTS = {
  maintenanceAlerts: true,
  downtimeAlerts: true,
  releaseNotes: true,
  securityNotifications: true,
  betaProgram: false,
  communityEvents: false,
}

export const PRIVACY_DEFAULTS = {
  profilePublic: false,
  searchVisibility: true,
  analyticsOptIn: false,
}

export const PROFILE_FORM_DEFAULTS = {
  displayName: "",
  headline: "",
  bio: "",
  location: "",
  website: "",
  handle: "",
}

export const SECURITY_DEFAULTS = {
  twoFactorEnabled: false,
  twoFactorSetupRequired: false,
  loginAlerts: true,
  backupCodesRemaining: 5,
  activeSessions: 1,
  lastPasswordChange: null as string | null,
}
