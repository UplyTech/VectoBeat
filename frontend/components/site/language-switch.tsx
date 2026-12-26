"use client"

import { cn } from "@/lib/utils"
import { useSetUiLanguage, useUiLanguage } from "@/lib/ui-language"

export function LanguageSwitch({ className }: { className?: string }) {
  const language = useUiLanguage()
  const setLanguage = useSetUiLanguage()
  return (
    <div role="group" aria-label={language === "de" ? "Sprache" : "Language"} className={cn("inline-flex rounded-lg border border-border p-0.5 text-sm font-semibold", className)}>
      {(["de", "en"] as const).map((code) => (
        <button
          key={code}
          type="button"
          lang={code}
          aria-pressed={language === code}
          aria-label={code === "de" ? "Deutsch" : "English"}
          onClick={() => language !== code && setLanguage(code)}
          className={cn(
            "min-h-8 min-w-9 rounded-md px-2 transition-colors",
            language === code ? "bg-foreground/12 text-foreground" : "text-foreground/60 hover:text-foreground",
          )}
        >
          {code.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
