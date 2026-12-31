"use client"

import { useCallback, useEffect, useState } from "react"
import { RefreshCw } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Status = { online: boolean; latencyMs: number | null; uptimeSeconds: number | null; checkedAt: string }
export type HistoryPoint = { at: string; ms: number }

/** Checks every 30 seconds whether the bot answers. */
export function LiveStatus({ initial, history }: { initial: Status; history: HistoryPoint[] }) {
  const text = useText()
  const locale = useLocale()
  const [status, setStatus] = useState(initial)
  const [busy, setBusy] = useState(false)
  const [reachable, setReachable] = useState(true)

  const check = useCallback(async () => {
    setBusy(true)
    try {
      setStatus(await apiClient<Status>("/api/status-summary", { cache: "no-store" }))
      setReachable(true)
    } catch {
      setReachable(false)
    } finally {
      setBusy(false)
    }
  }, [])

  // Times are in the clock of the reader, which the server does not know.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  useEffect(() => {
    const timer = window.setInterval(() => void check(), 30_000)
    return () => window.clearInterval(timer)
  }, [check])

  const days = status.uptimeSeconds ? Math.floor(status.uptimeSeconds / 86_400) : 0
  const hours = status.uptimeSeconds ? Math.floor((status.uptimeSeconds % 86_400) / 3600) : 0
  const parts = [
    { name: text({ en: "Bot on Discord", de: "Bot auf Discord" }), ok: status.online, note: status.online ? text({ en: "Answers commands", de: "Beantwortet Befehle" }) : text({ en: "Does not answer at the moment", de: "Antwortet gerade nicht" }) },
    { name: text({ en: "Website and Control Panel", de: "Website und Control Panel" }), ok: reachable, note: reachable ? text({ en: "You are looking at it", de: "Du siehst sie gerade" }) : text({ en: "Our server does not answer", de: "Unser Server antwortet nicht" }) },
  ]
  const top = Math.max(1, ...history.map((point) => point.ms))

  return (
    <>
      <div className={cn("rounded-2xl border p-6 sm:p-9", status.online && reachable ? "border-emerald-400/50 bg-emerald-400/8" : "border-amber-400/50 bg-amber-400/8")}>
        <p aria-live="polite" className="font-display text-3xl font-extrabold sm:text-5xl">
          {status.online && reachable ? text({ en: "Everything is running.", de: "Alles läuft." }) : text({ en: "Something is stuck.", de: "Da hakt etwas." })}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-lg text-foreground/75">
          <span>
            {text({ en: "Checked at", de: "Geprüft um" })} {mounted ? new Date(status.checkedAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) : "…"}
          </span>
          <button type="button" onClick={() => void check()} disabled={busy} className="btn btn-sm btn-line">
            <RefreshCw size={15} className={busy ? "animate-spin" : ""} /> {text({ en: "Check again", de: "Noch einmal prüfen" })}
          </button>
        </div>
      </div>

      <ul className="mt-10 border-t border-border">
        {parts.map((part) => (
          <li key={part.name} className="flex flex-wrap items-center justify-between gap-x-8 gap-y-1 border-b border-border py-5">
            <span className="text-xl font-semibold">{part.name}</span>
            <span className="flex items-center gap-2.5 text-lg text-foreground/75">
              <span className={cn("size-2.5 rounded-full", part.ok ? "bg-emerald-400" : "bg-amber-400")} /> {part.note}
            </span>
          </li>
        ))}
      </ul>

      <dl className="mt-12 flex flex-wrap gap-x-14 gap-y-8">
        {status.latencyMs !== null && (
          <div className="flex flex-col-reverse">
            <dt className="mt-1 text-foreground/65">{text({ en: "until the bot answers", de: "bis der Bot antwortet" })}</dt>
            <dd className="font-display text-5xl font-extrabold tabular-nums">{Math.round(status.latencyMs)} ms</dd>
          </div>
        )}
        {status.uptimeSeconds !== null && (
          <div className="flex flex-col-reverse">
            <dt className="mt-1 text-foreground/65">{text({ en: "since the last restart", de: "seit dem letzten Neustart" })}</dt>
            <dd className="font-display text-5xl font-extrabold tabular-nums">{text({ en: `${days} d ${hours} h`, de: `${days} T ${hours} Std.` })}</dd>
          </div>
        )}
      </dl>

      {history.length > 3 && (
        <figure className="mt-14">
          <figcaption className="text-xl font-semibold">{text({ en: "Response time, latest measurements", de: "Antwortzeit, letzte Messungen" })}</figcaption>
          <div className="mt-5 flex h-36 items-end gap-[3px]">
            {history.map((point, index) => (
              <span key={index} title={mounted ? `${new Date(point.at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}, ${Math.round(point.ms)} ms` : undefined} className={cn("min-w-0 flex-1 rounded-t-sm", point.ms > 500 ? "bg-amber-400" : "bg-primary")} style={{ height: `${Math.max(4, (point.ms / top) * 100)}%` }} />
            ))}
          </div>
          <p className="mt-2 text-foreground/60">{text({ en: `Highest value: ${Math.round(top)} ms`, de: `Höchster Wert: ${Math.round(top)} ms` })}</p>
        </figure>
      )}
    </>
  )
}
