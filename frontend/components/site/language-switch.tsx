"use client"

import { Languages } from "lucide-react"
import { LANGUAGES, LANGUAGE_CODES, isUiLanguage } from "@/lib/i18n/languages"
import { useSetUiLanguage, useText, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** Two or three languages stand next to each other; from the fourth on it becomes a list. */
export function LanguageSwitch({ className }: { className?: string }) {
  const text = useText()
  const language = useUiLanguage()
  const setLanguage = useSetUiLanguage()
  const label = text({ en: "Language", de: "Sprache" })

  if (LANGUAGE_CODES.length > 3) {
    return (
      <label className={cn("inline-flex min-h-10 items-center gap-2 rounded-lg border border-border pl-3 text-[15px]", className)}>
        <Languages size={18} className="shrink-0 text-foreground/60" />
        <span className="sr-only">{label}</span>
        <select value={language} onChange={(event) => isUiLanguage(event.target.value) && setLanguage(event.target.value)} className="min-h-10 bg-transparent pr-2 font-semibold">
          {LANGUAGE_CODES.map((code) => (
            <option key={code} value={code} lang={code}>
              {LANGUAGES[code].name}
            </option>
          ))}
        </select>
      </label>
    )
  }
  return (
    <div role="group" aria-label={label} className={cn("inline-flex rounded-lg border border-border p-0.5 text-sm font-semibold", className)}>
      {LANGUAGE_CODES.map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={language === code}
          onClick={() => language !== code && setLanguage(code)}
          className={cn("relative min-h-8 min-w-9 rounded-md px-2 transition-colors", language === code ? "bg-foreground/12 text-foreground" : "text-foreground/60 hover:text-foreground")}
        >
          {code.toUpperCase()}
          <span className="sr-only"> {LANGUAGES[code].name}</span>
        </button>
      ))}
    </div>
  )
}
