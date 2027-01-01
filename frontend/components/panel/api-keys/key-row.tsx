"use client"

/** One key. */
import { useState } from "react"
import { ChevronDown } from "lucide-react"
import { useLocale, useText, useUiLanguage } from "@/lib/ui-language"
import { RIGHTS, type Key } from "./key"

export function KeyRow({ entry, busy, onChange, onRemove }: { entry: Key; busy: boolean; onChange: (_key: Key, _action: string, _more?: Record<string, unknown>, _back?: () => void) => void; onRemove: (_key: Key) => void }) {
  const text = useText()
  const locale = useLocale()
  const language = useUiLanguage()
  const [sure, setSure] = useState(false)
  const day = (value: string) => new Date(value).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })
  const used = () => {
    if (!entry.lastUsedAt) return text({ en: "Never used", de: "Noch nie benutzt" })
    const minutes = Math.round((Date.now() - Date.parse(entry.lastUsedAt)) / 60_000)
    const ago = new Intl.RelativeTimeFormat(language, { numeric: "auto" })
    const when = minutes < 60 ? ago.format(-minutes, "minute") : minutes < 1440 ? ago.format(-Math.round(minutes / 60), "hour") : ago.format(-Math.round(minutes / 1440), "day")
    return text({ en: `Last used ${when}`, de: `Zuletzt benutzt ${when}` })
  }
  const setEnd = (expiresAt: string | null, undoable = true) => {
    const before = entry.expiresAt ?? null
    onChange(entry, "set_expiry", { expiresAt }, undoable ? () => setEnd(before, false) : undefined)
  }
  const active = entry.status === "active"
  const today = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
  return (
    <li className="border-b border-border/70 last:border-0">
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 py-3.5 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1 basis-48">
            <span className="font-semibold group-hover:text-primary">{entry.label}</span>
            {!active && <span className="ml-3 text-amber-300">{entry.leakDetected ? text({ en: "Blocked, others may know it", de: "Gesperrt, andere könnten ihn kennen" }) : text({ en: "Switched off", de: "Abgeschaltet" })}</span>}
            <span className="block text-base text-foreground/60" suppressHydrationWarning>{used()}</span>
          </span>
          <code className="font-mono text-sm text-foreground/60">…{entry.lastFour}</code>
          <ChevronDown aria-hidden size={17} className="text-foreground/50 transition-transform group-open:rotate-180" />
        </summary>
        <div className="grid gap-4 pb-5">
          <p className="text-base text-foreground/70">
            {text({ en: `Created on ${day(entry.createdAt)}. May: `, de: `Erstellt am ${day(entry.createdAt)}. Darf: ` })}
            {entry.scopes.map((scope) => { const right = RIGHTS.find((other) => other.value === scope); return right ? text(right.name) : scope }).join(", ")}.
          </p>
          <label className="flex flex-wrap items-center gap-3 text-base">
            {text({ en: "Expires on", de: "Läuft ab am" })}
            <input type="date" min={today} disabled={busy} value={entry.expiresAt?.slice(0, 10) ?? ""} onChange={(event) => setEnd(event.target.value ? new Date(`${event.target.value}T23:59:59`).toISOString() : null)} className="field w-44" />
            {!entry.expiresAt && <span className="text-foreground/60">{text({ en: "never", de: "nie" })}</span>}
          </label>
          <div className="flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={() => onChange(entry, "rotate")} className="btn btn-sm btn-line">{text({ en: "Replace with a new key", de: "Durch neuen Schlüssel ersetzen" })}</button>
            {active ? (
              <button type="button" disabled={busy} onClick={() => onChange(entry, "disable", {}, () => onChange(entry, "enable"))} className="btn btn-sm btn-line">{text({ en: "Switch off", de: "Abschalten" })}</button>
            ) : (
              <button type="button" disabled={busy} onClick={() => { if (entry.leakDetected) onChange(entry, "clear_leak"); onChange(entry, "enable") }} className="btn btn-sm btn-line">{text({ en: "Switch on", de: "Einschalten" })}</button>
            )}
            {sure ? (
              <button type="button" disabled={busy} onClick={() => onRemove(entry)} className="btn btn-sm border border-red-400 text-red-300">{text({ en: "Delete for good", de: "Endgültig löschen" })}</button>
            ) : (
              <button type="button" disabled={busy} onClick={() => setSure(true)} className="btn btn-sm btn-line hover:border-red-400 hover:text-red-400">{text({ en: "Delete", de: "Löschen" })}</button>
            )}
          </div>
        </div>
      </details>
    </li>
  )
}
