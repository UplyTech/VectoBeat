import { cookies, headers } from "next/headers"
import { LANGUAGE_KEY, detectUiLanguage, type UiLanguage } from "./ui-language-detect"

/** Language of this request: the visitor's choice, then the browser. Clients that send nothing (crawlers) get English. */
export const getUiLanguage = async (): Promise<UiLanguage> => {
  const stored = (await cookies()).get(LANGUAGE_KEY)?.value
  return detectUiLanguage(stored, (await headers()).get("accept-language") || "en")
}

/** `text({ en, de })` for server components. */
export const getText = async () => {
  const language = await getUiLanguage()
  return Object.assign(<T,>(value: { en: T; de: T }) => value[language], { language })
}
