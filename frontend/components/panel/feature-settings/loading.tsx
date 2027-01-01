"use client"

/** While the settings are on their way. */
import { useText } from "@/lib/ui-language"

/** Grey rows of about the height of the settings. */
export function SettingsLoading() {
  const text = useText()
  return (
    <div role="status" className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <span className="sr-only">{text({ en: "Loading settings", de: "Einstellungen werden geladen" })}</span>
      {[0, 1, 2].map((row) => (
        <div key={row} aria-hidden className="flex items-center justify-between gap-8 border-b border-border/70 py-5 last:border-0">
          <span className="h-4 w-48 rounded bg-foreground/10" />
          <span className="h-9 w-28 rounded-lg bg-foreground/10" />
        </div>
      ))}
    </div>
  )
}
