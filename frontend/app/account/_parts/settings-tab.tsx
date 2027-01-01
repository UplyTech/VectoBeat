"use client"

/** Page: language, contact and address. */
import { useText } from "@/lib/ui-language"
import { LANGUAGES, LANGUAGE_CODES } from "@/lib/i18n/languages"
import type { JSX } from "react"
import { LessMotion } from "@/components/account/less-motion"
import { SettingRow, TextSetting } from "@/components/panel/feature-settings"
import { Block } from "@/components/panel/ui"
import { T } from "@/components/site/t"

export const SettingsTab = ({
  preferences, uiLanguage, languageSaving, handleLanguageChange, formData, contactSaving,
  contactLoading, handleSaveContact, languageError, contactError, handleBillingPreferenceSave,
  addressField, billingSaving, billingError,
}: {
  preferences: { preferredLanguage: string; fullName: string; birthDate: string; addressCountry: string; addressState: string; addressCity: string; addressStreet: string; addressHouseNumber: string; addressPostalCode: string }
  uiLanguage: "tr" | "en" | "de" | "fr" | "es" | "it" | "nl" | "pl" | "pt"
  languageSaving: boolean
  handleLanguageChange: (value: string) => Promise<void>
  formData: { email: string; username: string; phone: string; discordId: string }
  contactSaving: boolean
  contactLoading: boolean
  handleSaveContact: (phone: string, undoable?: boolean) => Promise<void>
  languageError: string | null
  contactError: string | null
  handleBillingPreferenceSave: () => Promise<void>
  addressField: (key: "fullName" | "addressStreet" | "addressHouseNumber" | "addressCity" | "addressPostalCode" | "addressState" | "addressCountry", label: string, autoComplete?: string, className?: string) => JSX.Element
  billingSaving: boolean
  billingError: string | null
}) => {
  const text = useText()

  return (
    <>
      <Block title={text({ en: "Language and contact", de: "Sprache und Kontakt" })}>
        <SettingRow id="account-language" label={text({ en: "Language", de: "Sprache" })} description={text({ en: "For this website and our mails.", de: "Für diese Website und unsere Mails." })} wide>
          <select id="account-language" aria-describedby="account-language-hint" value={preferences.preferredLanguage || uiLanguage} disabled={languageSaving} onChange={(event) => void handleLanguageChange(event.target.value)} className="field">
            {LANGUAGE_CODES.map((code) => (
              <option key={code} value={code}>
                {LANGUAGES[code].name}
              </option>
            ))}
          </select>
        </SettingRow>
        <SettingRow id="account-email" label={text({ en: "Email", de: "E-Mail" })} description={text({ en: "Comes from Discord. Change it there and sign in again.", de: "Kommt von Discord. Ändere sie dort und melde dich neu an." })} wide>
          <p id="account-email" className="break-all">{formData.email || text({ en: "None", de: "Keine" })}</p>
        </SettingRow>
        <SettingRow id="account-phone" label={text({ en: "Phone", de: "Telefon" })} description={text({ en: "Optional, for questions from our support.", de: "Freiwillig, für Rückfragen vom Support." })} wide>
          <TextSetting id="account-phone" value={formData.phone ?? ""} maxLength={32} disabled={contactSaving || contactLoading} onCommit={(phone) => void handleSaveContact(phone)} />
        </SettingRow>
        {(languageError || contactError) && <p role="alert" className="mt-4 text-amber-300"><T>{languageError ?? contactError}</T></p>}
      </Block>
      <LessMotion />
      <Block title={text({ en: "Name and address for invoices", de: "Name und Adresse für Rechnungen" })} note={text({ en: "Only needed when you buy a plan.", de: "Nur nötig, wenn du einen Plan kaufst." })}>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            void handleBillingPreferenceSave()
          } }
          className="grid gap-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]"
        >
          {addressField("fullName", text({ en: "Name", de: "Name" }), "name", "sm:col-span-2")}
          {addressField("addressStreet", text({ en: "Street", de: "Straße" }), "address-line1")}
          {addressField("addressHouseNumber", text({ en: "House number", de: "Hausnummer" }))}
          {addressField("addressCity", text({ en: "City", de: "Ort" }), "address-level2")}
          {addressField("addressPostalCode", text({ en: "Postal code", de: "Postleitzahl" }), "postal-code")}
          {addressField("addressState", text({ en: "State", de: "Bundesland" }), "address-level1")}
          {addressField("addressCountry", text({ en: "Country", de: "Land" }), "country-name")}
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
            <button type="submit" disabled={billingSaving} className="btn btn-flow disabled:opacity-60">{text({ en: "Save", de: "Speichern" })}</button>
            {billingError && <p role="alert" className="text-amber-300"><T>{billingError}</T></p>}
          </div>
        </form>
      </Block>
    </>
  )
}
