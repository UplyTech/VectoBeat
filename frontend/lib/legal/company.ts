/**
 * Provider facts used by every legal text, the footer and mails.
 * Decisions of the owner from issue #55 (18.11.2026):
 * - address: the one from NOTICE (F2), no phone number (F3),
 * - two role addresses at uplytech.de only (F4),
 * - hosting on a rented server at 24fire, mail via own mailcow (F5, F6).
 * Facts that are not settled yet stay as `[[OFFEN: …]]`.
 */
export const LEGAL_UPDATED = "2026-11-19"

export const PROVIDER = {
  name: "Tim Hauke",
  tradeName: "UplyTech",
  street: "Albert-Schweitzer-Ring 42",
  postalCity: "25524 Itzehoe",
  countryDe: "Deutschland",
  countryEn: "Germany",
} as const

export const SUPPORT_EMAIL = "support@uplytech.de"
export const PRIVACY_EMAIL = "privacy@uplytech.de"

export const PANEL_HOST = "vectobeat.uplytech.de"
export const COMPANY_WEBSITE = "https://www.uplytech.de"
export const COMPANY_WEBSITE_LABEL = "www.uplytech.de"

export const mailLink = (address: string) => `[${address}](mailto:${address})`

/** Single-line address for running text. */
export const providerLine = (lang: "de" | "en") =>
  `${PROVIDER.name}, ${PROVIDER.tradeName}, ${PROVIDER.street}, ${PROVIDER.postalCity}, ${
    lang === "de" ? PROVIDER.countryDe : PROVIDER.countryEn
  }`

export const OPEN = {
  legalFormDe: "[[OFFEN: Rechtsform nach der Gewerbeanmeldung, z. B. Einzelunternehmen]]",
  legalFormEn: "[[OFFEN: legal form after the business registration, e.g. sole proprietorship]]",
  vatDe: "[[OFFEN: USt-IdNr. bzw. Hinweis nach § 19 UStG, nach Klärung mit dem Steuerberater]]",
  vatEn: "[[OFFEN: VAT ID or note under Section 19 UStG, after clarification with the tax adviser]]",
  priceTaxDe: "[[OFFEN: Umsatzsteuer-Hinweis zu den Preisen (inkl. USt oder § 19 UStG), nach Klärung mit dem Steuerberater]]",
  priceTaxEn: "[[OFFEN: VAT note for prices (incl. VAT or Section 19 UStG), after clarification with the tax adviser]]",
  hosterDe: "[[OFFEN: Firmierung und Sitz von 24fire laut Auftragsverarbeitungsvertrag]]",
  hosterEn: "[[OFFEN: legal name and seat of 24fire as stated in the data processing agreement]]",
} as const
