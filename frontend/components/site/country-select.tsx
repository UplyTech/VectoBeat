"use client"

import { useEffect, useMemo, useState } from "react"
import { Coins } from "lucide-react"
import { countryOptions } from "@/lib/country"
import { usePrice, useSetCountry } from "@/lib/money"
import { useCountry, useText, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** Country for currency, dates and numbers. The language is chosen separately. */
export function CountrySelect({ className }: { className?: string }) {
  const text = useText()
  const language = useUiLanguage()
  const country = useCountry()
  const setCountry = useSetCountry()
  const { currency } = usePrice()
  // Server and browser spell and sort country names differently, so the full list follows after the first paint.
  const [ready, setReady] = useState(false)
  useEffect(() => setReady(true), [])
  const options = useMemo(() => countryOptions(language).filter((entry) => ready || entry.code === country), [language, ready, country])
  return (
    <label className={cn("inline-flex min-h-10 max-w-full items-center gap-2 rounded-lg border border-border pl-3 text-sm font-semibold", className)}>
      <Coins size={16} className="shrink-0 text-foreground/60" />
      <span className="sr-only">{text({ en: "Country and currency", de: "Land und Währung" })}</span>
      <select value={country ?? ""} onChange={(event) => event.target.value && setCountry(event.target.value)} className="min-h-10 min-w-0 max-w-52 bg-transparent pr-2">
        {!country && <option value="">{text({ en: "Choose a country", de: "Land wählen" })}</option>}
        {options.map((entry) => (
          <option key={entry.code} value={entry.code} suppressHydrationWarning>
            {entry.code === country ? `${entry.name}, ${currency}` : entry.name}
          </option>
        ))}
      </select>
    </label>
  )
}
