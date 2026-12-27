"use client"

import { ChevronRight, CircleCheck } from "lucide-react"
import { Numbers } from "./numbers"
import { Block } from "@/components/panel/ui"
import { useLocale, useText } from "@/lib/ui-language"

type Words = { en: string; de: string }
export type Waiting = { tickets: number; messages: number; appeals: number; payments: number }
type Snapshot = { recordedAt: string; uptimePercent?: number | null; avgResponseMs?: number | null }
type Latest = { id: string; title: string; kind: Words; at: string | null }

/** What waits for somebody, most pressing first. */
export const todoToday = ({ tickets, messages, appeals, payments }: Waiting): Array<{ tab: string; count: number; words: Words }> =>
  [
    { tab: "ticket", count: tickets, words: tickets === 1 ? { en: "1 ticket waits for an answer", de: "1 Ticket wartet auf Antwort" } : { en: `${tickets} tickets wait for an answer`, de: `${tickets} Tickets warten auf Antwort` } },
    { tab: "contacts", count: messages, words: messages === 1 ? { en: "1 message from the website waits for an answer", de: "1 Nachricht von der Website wartet auf Antwort" } : { en: `${messages} messages from the website wait for an answer`, de: `${messages} Nachrichten von der Website warten auf Antwort` } },
    { tab: "appeals", count: appeals, words: appeals === 1 ? { en: "1 person objects to a ban", de: "1 Person wehrt sich gegen eine Sperre" } : { en: `${appeals} people object to a ban`, de: `${appeals} Personen wehren sich gegen eine Sperre` } },
    { tab: "subscriptions", count: payments, words: payments === 1 ? { en: "1 payment has failed", de: "1 Zahlung ist fehlgeschlagen" } : { en: `${payments} payments have failed`, de: `${payments} Zahlungen sind fehlgeschlagen` } },
  ].filter((entry) => entry.count > 0)

export function AdminOverview({
  loaded,
  failed,
  waiting,
  people,
  plans,
  monthly,
  readers,
  health,
  latest,
  onOpen,
}: {
  loaded: boolean
  /** Something could not be loaded, so "nothing to do" would be a guess. */
  failed: boolean
  waiting: Waiting
  people: number
  plans: number
  monthly: number
  readers: number
  /** null while loading */
  health: Snapshot[] | null
  latest: Latest[]
  onOpen: (_tab: string) => void
}) {
  const text = useText()
  const locale = useLocale()
  const todo = todoToday(waiting)
  const euros = new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" })
  return (
    <div className="space-y-8">
      <Block title={text({ en: "To do today", de: "Heute zu tun" })}>
        {!loaded ? (
          <p role="status" className="text-foreground/60">{text({ en: "Looking …", de: "Wird nachgesehen …" })}</p>
        ) : (
          <>
            {failed && <p role="alert" className="mb-3 text-amber-300">{text({ en: "Not everything could be loaded. Please reload the page.", de: "Nicht alles ließ sich laden. Bitte lade die Seite neu." })}</p>}
            {todo.length === 0 && !failed && (
              <p className="flex items-center gap-2.5 text-lg">
                <CircleCheck aria-hidden size={20} className="text-emerald-400" /> {text({ en: "Nothing. Everybody has an answer.", de: "Nichts. Alle haben eine Antwort." })}
              </p>
            )}
            <ul>
              {todo.map((entry) => (
                <li key={entry.tab} className="border-b border-border/70 last:border-0">
                  <button type="button" onClick={() => onOpen(entry.tab)} className="group flex min-h-14 w-full items-center justify-between gap-4 text-left text-lg font-semibold hover:text-primary">
                    {text(entry.words)} <ChevronRight aria-hidden size={20} className="shrink-0 text-foreground/50 group-hover:text-primary" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Block>
      {loaded && !failed && (
        <Numbers
          items={[
            { label: text({ en: "Accounts", de: "Konten" }), value: people },
            { label: text({ en: "Paid plans", de: "Bezahlte Pläne" }), value: plans },
            { label: text({ en: "Income a month", de: "Einnahmen im Monat" }), value: euros.format(monthly) },
            { label: text({ en: "Newsletter readers", de: "Newsletter-Leser" }), value: readers },
          ]}
        />
      )}
      <div className="grid gap-5 lg:grid-cols-2">
        <Chart title={text({ en: "Response time of the bot", de: "Antwortzeit des Bots" })} rows={health} value={(row) => row.avgResponseMs} show={(value) => `${Math.round(value).toLocaleString(locale)} ms`} top={200} />
        <Chart title={text({ en: "Time online", de: "Zeit online" })} rows={health} value={(row) => row.uptimePercent} show={(value) => `${value.toLocaleString(locale, { maximumFractionDigits: 2 })} %`} top={100} />
      </div>
      <Block title={text({ en: "What happened last", de: "Was zuletzt passiert ist" })}>
        {latest.length === 0 && <p className="text-foreground/65">{loaded ? text({ en: "Nothing yet.", de: "Noch nichts." }) : text({ en: "Loading …", de: "Wird geladen …" })}</p>}
        <ul>
          {latest.map((entry) => (
            <li key={entry.id} className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-border/70 py-3 last:border-0">
              <span className="min-w-0 flex-1 basis-56">
                <span className="text-foreground/65">{text(entry.kind)}: </span>
                <span className="font-semibold">{entry.title}</span>
              </span>
              {entry.at && (
                <time dateTime={entry.at} className="text-foreground/60">
                  {new Date(entry.at).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                </time>
              )}
            </li>
          ))}
        </ul>
      </Block>
    </div>
  )
}

/** One figure over time with a scale of its own. */
function Chart({ title, rows, value, show, top }: { title: string; rows: Snapshot[] | null; value: (_row: Snapshot) => number | null | undefined; show: (_value: number) => string; top: number }) {
  const text = useText()
  const locale = useLocale()
  const points = (rows ?? []).flatMap((row) => {
    const amount = value(row)
    return typeof amount === "number" && Number.isFinite(amount) ? [{ at: row.recordedAt, amount }] : []
  })
  const most = Math.max(top, ...points.map((point) => point.amount))
  const x = (i: number) => (points.length < 2 ? 0 : (i / (points.length - 1)) * 400)
  const y = (amount: number) => 96 - (amount / most) * 92
  const when = (at: string) => new Date(at).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
  const last = points.at(-1)
  return (
    <Block title={title}>
      {rows === null ? (
        <p role="status" className="text-foreground/60">{text({ en: "Loading …", de: "Wird geladen …" })}</p>
      ) : points.length < 2 || !last ? (
        <p className="text-foreground/65">{text({ en: "No measurements yet.", de: "Noch keine Messwerte." })}</p>
      ) : (
        <>
          <p className="font-display text-3xl font-extrabold tabular-nums">{show(last.amount)}</p>
          <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
            <svg viewBox="0 0 400 100" preserveAspectRatio="none" className="h-28 w-full" role="img" aria-label={text({ en: `${title}, now ${show(last.amount)}`, de: `${title}, jetzt ${show(last.amount)}` })}>
              {[4, 96].map((line) => (
                <line key={line} x1="0" x2="400" y1={line} y2={line} stroke="currentColor" strokeOpacity="0.18" vectorEffect="non-scaling-stroke" />
              ))}
              <polyline points={points.map((point, i) => `${x(i)},${y(point.amount)}`).join(" ")} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <span aria-hidden className="flex flex-col justify-between text-sm tabular-nums text-foreground/60">
              <span>{show(most)}</span>
              <span>{show(0)}</span>
            </span>
          </div>
          <p className="mt-2 flex justify-between text-sm text-foreground/60">
            <time dateTime={points[0].at}>{when(points[0].at)}</time>
            <time dateTime={last.at}>{when(last.at)}</time>
          </p>
        </>
      )}
    </Block>
  )
}
