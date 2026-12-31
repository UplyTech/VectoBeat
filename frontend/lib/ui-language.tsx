"use client"

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { localeFor } from "./country"
import { isOnline, isStandard, offerLanguages } from "./i18n/languages"
import { layOver, pick, translate, type Words } from "./i18n/translate"
import { detectUiLanguage, type UiLanguage } from "./ui-language-detect"

export { detectUiLanguage, legalHref, LANGUAGE_KEY, type UiLanguage } from "./ui-language-detect"

const LanguageContext = createContext<UiLanguage | null>(null)
const CountryContext = createContext<string | null>(null)

/** The root layout reads the language on the server and hands it down, so the first paint is already right. */
export function UiLanguageProvider({ language, country = null, accepted, online, children }: { language: UiLanguage; country?: string | null; accepted?: Record<string, string>; /** Languages everybody can choose. */ online?: UiLanguage[]; children: ReactNode }) {
  // Before the first text below is looked up. The same texts again change nothing.
  if (accepted) layOver(language, accepted)
  if (online) offerLanguages(online)
  return (
    <LanguageContext.Provider value={language}>
      <CountryContext.Provider value={country}>{children}</CountryContext.Provider>
    </LanguageContext.Provider>
  )
}

/** Two-letter code of the visitor's country, null when neither browser nor visitor named one. */
export const useCountry = () => useContext(CountryContext)

export function useUiLanguage(): UiLanguage {
  const provided = useContext(LanguageContext)
  const [detected, setDetected] = useState<UiLanguage>("de")
  useEffect(() => {
    if (provided) return
    let stored: string | null = null
    try {
      stored = window.localStorage.getItem("preferred_language")
    } catch {
      stored = null
    }
    setDetected(detectUiLanguage(stored, window.navigator.language))
  }, [provided])
  return provided ?? detected
}

/** Remembers the choice in a cookie (read by the server) and repaints the page. */
export function useSetUiLanguage() {
  const router = useRouter()
  return useCallback(
    (language: UiLanguage) => {
      document.cookie = `preferred_language=${language}; path=/; max-age=31536000; samesite=lax`
      try {
        window.localStorage.setItem("preferred_language", language)
      } catch {
        // private mode: the cookie is enough
      }
      // Signed in: keep it in the account too, so mails and invoices arrive in the same language.
      let discordId: string | null = null
      try {
        discordId = window.localStorage.getItem("discord_user_id")
      } catch {
        // private mode: nothing to look up
      }
      // A preview of a language that is not online yet stays out of the account.
      if (discordId && isOnline(language)) {
        void fetch("/api/preferences", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ discordId, preferredLanguage: language }),
          keepalive: true,
        }).catch(() => undefined)
      }
      // The texts of the other languages come with a script in the head, so the page has to load again.
      if (isStandard(language)) router.refresh()
      else window.location.reload()
    },
    [router],
  )
}

/** Locale for dates and numbers: words of the language, order and signs of the country. */
export const useLocale = () => localeFor(useUiLanguage(), useCountry())

/** `text({ en, de })` in the current language. */
export function useText() {
  const language = useUiLanguage()
  return useCallback(<T,>(value: Words<T>) => pick(value, language), [language])
}

/** For places that need a plain string (placeholder, aria-label, confirm): `tr("Search")`. */
export function useTr() {
  const language = useUiLanguage()
  return useCallback((text: string) => translate(text, language), [language])
}
