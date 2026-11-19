/**
 * Provider facts used by every legal text, the footer and mails.
 * Decisions of the owner from issue #55 (18.11.2026):
 * - address: the one from NOTICE (F2), no phone number (F3) except in
 *   the withdrawal notice and the pre-contract information (H1, 19.11.2026),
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

/**
 * Phone number for consumer contracts only (review H1, owner decision
 * 19.11.2026): withdrawal notice (Annex 1 EGBGB, note 2) and the pre-contract
 * information in the terms (Art. 246a § 1(1) no. 3 EGBGB). F3 still applies
 * everywhere else: not in the imprint, the footer or contact pages.
 */
export const CONSUMER_CONTRACT_PHONE = "+49 1575 1578216"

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

/**
 * Still open on purpose (owner, 19.11.2026): legal form, VAT ID or business
 * identification number and the tax note for prices. Nothing is registered
 * yet; once it is, these facts will come from the UplyTech API (issue #80)
 * instead of being typed in here. Until then they stay `[[OFFEN: …]]` so the
 * pages show them as open, and the tax note is settled with the tax adviser.
 */
export const OPEN = {
  vatDe: "[[OFFEN: USt-IdNr. bzw. Wirtschafts-Identifikationsnummer (§ 5 Abs. 1 Nr. 6 DDG), falls vergeben; sonst Hinweis nach § 19 UStG, nach Klärung mit dem Steuerberater]]",
  vatEn: "[[OFFEN: VAT ID or business identification number (Section 5(1) no. 6 DDG), if assigned; otherwise note under Section 19 UStG, after clarification with the tax adviser]]",
  priceTaxDe: "[[OFFEN: Umsatzsteuer-Hinweis zu den Preisen (inkl. USt oder § 19 UStG), nach Klärung mit dem Steuerberater]]",
  priceTaxEn: "[[OFFEN: VAT note for prices (incl. VAT or Section 19 UStG), after clarification with the tax adviser]]",
} as const

/** Hosting provider, as in its imprint (24fire.de/impressum, read 19.11.2026; Amtsgericht Mannheim HRB 747763). */
export const HOSTER = {
  name: "24fire GmbH",
  address: "Kronenstraße 4, 68723 Schwetzingen",
} as const
