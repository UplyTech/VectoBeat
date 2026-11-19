"use client"

import { useEffect, useState } from "react"

export type UiLanguage = "de" | "en"

/**
 * German unless the stored account language or the browser asks for
 * something else. Server render and first client render are German, so the
 * German legal wording is visible first (issue #55).
 */
export const detectUiLanguage = (stored: string | null | undefined, browser: string | null | undefined): UiLanguage => {
  const pick = (value: string | null | undefined) => {
    const lower = (value ?? "").trim().toLowerCase()
    if (lower.startsWith("de")) return "de" as const
    if (lower.startsWith("en")) return "en" as const
    return null
  }
  const fromStore = pick(stored)
  if (fromStore) return fromStore
  if (!browser || !browser.trim()) return "de"
  return pick(browser) === "de" ? "de" : "en"
}

export function useUiLanguage(): UiLanguage {
  const [language, setLanguage] = useState<UiLanguage>("de")
  useEffect(() => {
    let stored: string | null = null
    try {
      stored = window.localStorage.getItem("preferred_language")
    } catch {
      stored = null
    }
    setLanguage(detectUiLanguage(stored, window.navigator.language))
  }, [])
  return language
}

/** Link to a legal page in the given language (German is the default). */
export const legalHref = (path: string, language: UiLanguage) => (language === "en" ? `${path}?lang=en` : path)
