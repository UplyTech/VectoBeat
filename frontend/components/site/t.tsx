"use client"

import { Children, type ReactNode } from "react"
import { translate } from "@/lib/i18n/translate"
import { useUiLanguage } from "@/lib/ui-language"

/** English text in, the visitor's language out: `<T>Save changes</T>`. Unknown texts stay as they are. */
export function T({ children }: { children?: ReactNode }) {
  const language = useUiLanguage()
  if (language === "en") return children
  const parts = Children.toArray(children)
  if (parts.length > 0 && parts.every((part) => typeof part === "string" || typeof part === "number")) {
    return translate(parts.join(""), language)
  }
  return Children.map(children, (part) => (typeof part === "string" ? translate(part, language) : part))
}
