"use client"

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react"
import { useRouter } from "next/navigation"
import { localeOf } from "./i18n/languages"
import { pick, translate, type Words } from "./i18n/translate"
import { detectUiLanguage, type UiLanguage } from "./ui-language-detect"

export { detectUiLanguage, legalHref, LANGUAGE_KEY, type UiLanguage } from "./ui-language-detect"

const LanguageContext = createContext<UiLanguage | null>(null)

/** The root layout reads the language on the server and hands it down, so the first paint is already right. */
export function UiLanguageProvider({ language, children }: { language: UiLanguage; children: ReactNode }) {
  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>
}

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
      if (discordId) {
        void fetch("/api/preferences", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ discordId, preferredLanguage: language }),
          keepalive: true,
        }).catch(() => undefined)
      }
      router.refresh()
    },
    [router],
  )
}

/** Locale for dates and numbers in the current language. */
export const useLocale = () => localeOf(useUiLanguage())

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
