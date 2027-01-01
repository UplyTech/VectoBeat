/** What all mails to people use. */
import { pick, type Words } from "@/lib/i18n/translate"
import type { UiLanguage } from "@/lib/ui-language-detect"

const appUrl =
  process.env.NEXT_PUBLIC_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")

export const normalizedAppUrl = appUrl.replace(/\/$/, "")

/** `say({ en, de })` in the language of the recipient. */
export const speaker =
  (language: UiLanguage) =>
  <T,>(words: Words<T>) =>
    pick(words, language)

export const SECURITY_BUTTON: Words = { en: "Open your account", de: "Konto öffnen" }
