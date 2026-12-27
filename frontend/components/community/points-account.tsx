"use client"

import { useState, type FormEvent } from "react"
import { findAchievement } from "@/lib/community/achievements"
import { DAY_CHOICES, POINTS, POINTS_PER_DAY } from "@/lib/community/point-rules"
import type { Words } from "@/lib/i18n/translate"
import { useLocale, useText } from "@/lib/ui-language"
import { useCommunity } from "./use-community"

export type Points = { balance: number; bookings: Array<{ id: string; amount: number; reason: string; ref: string; createdAt: string }> }

const REASONS: Record<string, Words> = {
  solution: { en: "Best answer in the forum", de: "Beste Antwort im Forum" },
  idea: { en: "Your idea is built", de: "Deine Idee ist gebaut" },
  playlist: { en: "Playlist of the week", de: "Playlist der Woche" },
  achievement: { en: "Achievement", de: "Erfolg" },
  redeemed: { en: "Exchanged for Pro days", de: "Gegen Pro-Tage getauscht" },
}

export function PointsAccount({ points, redeeming, servers, onChange }: { points: Points; redeeming: "plan" | "trial" | null; servers: Array<{ id: string; name: string }>; onChange: () => Promise<void> }) {
  const text = useText()
  const locale = useLocale()
  const { ask, problem } = useCommunity()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium" })

  const redeem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    setBusy(true)
    setNote(null)
    try {
      const { until } = await ask<{ until: string }>("/api/community/servers", { method: "POST", data: { step: "days", guildId: data.get("guildId"), days: Number(data.get("days")) } })
      const date = day.format(new Date(until))
      setNote({ good: true, words: text({ en: `Your server has Pro until ${date}. It ends by itself.`, de: `Dein Server hat Pro bis zum ${date}. Es endet von selbst.` }) })
      await onChange()
    } catch (error) {
      setNote({ good: false, words: problem(error) })
    }
    setBusy(false)
  }

  return (
    <section className="wrap pb-20">
      <div className="grid items-start gap-x-16 gap-y-8 lg:grid-cols-[auto_minmax(0,1fr)]">
        <p>
          <span className="font-display block text-7xl font-extrabold tabular-nums text-primary sm:text-8xl">{points.balance.toLocaleString(locale)}</span>
          <span className="text-xl font-semibold">{points.balance === 1 ? text({ en: "point", de: "Punkt" }) : text({ en: "points", de: "Punkte" })}</span>
        </p>
        <div className="max-w-2xl">
          <p className="text-lg text-foreground/80">
            {text({
              en: `A best answer brings ${POINTS.solution} points, a built idea ${POINTS.idea}, the playlist of the week ${POINTS.playlist}, and every achievement a few more. ${POINTS_PER_DAY} points are one day of Pro for a server.`,
              de: `Eine beste Antwort bringt ${POINTS.solution} Punkte, eine gebaute Idee ${POINTS.idea}, die Playlist der Woche ${POINTS.playlist}, und jeder Erfolg ein paar dazu. ${POINTS_PER_DAY} Punkte sind ein Tag Pro für einen Server.`,
            })}
          </p>
          {!redeeming ? (
            <p className="mt-3 text-foreground/70">{text({ en: "You can exchange them once Pro is available. Until then they are safe.", de: "Eintauschen kannst du sie, sobald es Pro gibt. Bis dahin gehen sie nicht verloren." })}</p>
          ) : servers.length === 0 ? (
            <p className="mt-3 text-foreground/70">{text({ en: "To exchange them you need a server that you run and that has VectoBeat.", de: "Zum Eintauschen brauchst du einen Server, den du leitest und auf dem VectoBeat ist." })}</p>
          ) : (
            <form onSubmit={(event) => void redeem(event)} className="mt-5 flex flex-wrap items-end gap-3">
              <label className="grid gap-1.5 font-medium">{text({ en: "Server", de: "Server" })}<select name="guildId" className="field w-auto max-w-64">{servers.map((server) => <option key={server.id} value={server.id}>{server.name}</option>)}</select></label>
              <label className="grid gap-1.5 font-medium">{text({ en: "How long", de: "Wie lange" })}<select name="days" className="field w-auto">{DAY_CHOICES.map((days) => <option key={days} value={days} disabled={points.balance < days * POINTS_PER_DAY}>{days === 1 ? text({ en: `1 day, ${POINTS_PER_DAY} points`, de: `1 Tag, ${POINTS_PER_DAY} Punkte` }) : text({ en: `${days} days, ${days * POINTS_PER_DAY} points`, de: `${days} Tage, ${days * POINTS_PER_DAY} Punkte` })}</option>)}</select></label>
              <button type="submit" disabled={busy || points.balance < POINTS_PER_DAY} className="btn btn-flow disabled:opacity-60">{redeeming === "trial" ? text({ en: "Get trial days", de: "Probetage holen" }) : text({ en: "Get Pro days", de: "Pro-Tage holen" })}</button>
            </form>
          )}
          {note && <p role="status" className={note.good ? "mt-3 text-foreground/85" : "mt-3 text-amber-300"}>{note.words}</p>}
          {points.bookings.length > 0 && (
            <details className="mt-5">
              <summary className="w-fit cursor-pointer text-foreground/75 hover:text-primary">{text({ en: "Where they come from", de: "Woher sie kommen" })}</summary>
              <ul className="mt-3 max-h-80 overflow-y-auto">
                {points.bookings.map((row) => {
                  const won = row.reason === "achievement" ? findAchievement(row.ref.split(":")[0]) : undefined
                  return (
                    <li key={row.id} className="grid grid-cols-[4rem_minmax(0,1fr)_auto] gap-3 border-t border-border py-2">
                      <span className="font-semibold tabular-nums">{row.amount > 0 ? `+${row.amount}` : row.amount}</span>
                      <span>{won ? text(won.title) : text(REASONS[row.reason] ?? REASONS.achievement)}</span>
                      <span className="text-foreground/60">{day.format(new Date(row.createdAt))}</span>
                    </li>
                  )
                })}
              </ul>
            </details>
          )}
        </div>
      </div>
    </section>
  )
}
