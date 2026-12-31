"use client"

import type { ReactNode } from "react"
import type { Numbers } from "@/lib/team/numbers"
import { useLocale, useText } from "@/lib/ui-language"
import { Heading, useTeamData } from "./parts"

/** The day in sentences, with one small picture: servers that came and went in the last two weeks. */
export function NumbersOfToday() {
  const text = useText()
  const locale = useLocale()
  const { data } = useTeamData<Numbers>("/api/team/numbers")
  if (!data) return null
  const n = (value: number) => value.toLocaleString(locale)
  const euro = (value: number) => value.toLocaleString(locale, { style: "currency", currency: "EUR" })
  const share = (part: number, whole: number) => `${Math.round((part / whole) * 100)} %`
  const { today, setUp, money } = data
  const change = data.servers !== null && data.before !== null ? data.servers - data.before : null
  return (
    <section className="mt-12">
      <Heading>{text({ en: "The day in numbers", de: "Der Tag in Zahlen" })}</Heading>
      <div className="grid items-end gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]">
        <dl className="grid max-w-3xl">
          <Fact name={text({ en: "Servers", de: "Server" })}>
            {data.servers === null ? text({ en: "The bot has not reported any yet.", de: "Der Bot hat noch keine gemeldet." }) : <><Big>{n(data.servers)}</Big> {change !== null && change !== 0 && text({ en: `${change > 0 ? "+" : ""}${n(change)} since yesterday, `, de: `${change > 0 ? "+" : ""}${n(change)} seit gestern, ` })}{text({ en: `today ${n(today.joined)} new and ${n(today.lost)} lost`, de: `heute ${n(today.joined)} neu und ${n(today.lost)} weg` })}</>}
          </Fact>
          {setUp && (
            <Fact name={text({ en: "Set up", de: "Eingerichtet" })}>
              {text({ en: `${share(setUp.opened, setUp.servers)} have changed a setting, on ${share(setUp.played, setUp.servers)} music has played`, de: `${share(setUp.opened, setUp.servers)} haben etwas eingestellt, auf ${share(setUp.played, setUp.servers)} lief schon Musik` })}
            </Fact>
          )}
          <Fact name={text({ en: "Trouble", de: "Störungen" })}>
            {[
              data.outages === null ? null : data.outages === 0 ? text({ en: "no outage in 24 hours", de: "kein Ausfall in 24 Stunden" }) : text({ en: data.outages === 1 ? "1 outage in 24 hours" : `${n(data.outages)} outages in 24 hours`, de: data.outages === 1 ? "1 Ausfall in 24 Stunden" : `${n(data.outages)} Ausfälle in 24 Stunden` }),
              data.errors === null ? null : data.errors === 0 ? text({ en: "no new error", de: "kein neuer Fehler" }) : text({ en: data.errors === 1 ? "1 new error" : `${n(data.errors)} new errors`, de: data.errors === 1 ? "1 neuer Fehler" : `${n(data.errors)} neue Fehler` }),
            ].filter(Boolean).join(", ") || text({ en: "nothing measured yet", de: "noch nichts gemessen" })}
          </Fact>
          {money && (
            <Fact name={text({ en: "Per month", de: "Im Monat" })}>
              {text({ en: `${euro(money.income)} from plans`, de: `${euro(money.income)} aus Plänen` })}
              {money.costs === null ? <span className="text-foreground/60">{text({ en: ", costs are not entered (TEAM_MONTHLY_COSTS)", de: ", Kosten sind nicht eingetragen (TEAM_MONTHLY_COSTS)" })}</span> : text({ en: `, ${euro(money.costs)} costs`, de: `, ${euro(money.costs)} Kosten` })}
            </Fact>
          )}
        </dl>
        <Days days={data.days} />
      </div>
    </section>
  )
}

const Big = ({ children }: { children: ReactNode }) => <span className="mr-2 font-display text-2xl font-extrabold tabular-nums">{children}</span>
const Fact = ({ name, children }: { name: string; children: ReactNode }) => (
  <div className="grid gap-x-6 border-t border-border/70 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:items-baseline">
    <dt className="text-foreground/65">{name}</dt>
    <dd className="text-lg">{children}</dd>
  </div>
)

function Days({ days }: { days: Numbers["days"] }) {
  const text = useText()
  const locale = useLocale()
  const most = Math.max(1, ...days.flatMap((day) => [day.joined, day.lost]))
  const sum = (key: "joined" | "lost") => days.reduce((total, day) => total + day[key], 0)
  if (!sum("joined") && !sum("lost")) return null
  const label = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, { day: "numeric", month: "short", timeZone: "UTC" })
  return (
    <figure>
      <figcaption className="mb-3 text-foreground/65">{text({ en: `Last two weeks: ${sum("joined")} servers came, ${sum("lost")} went`, de: `Letzte zwei Wochen: ${sum("joined")} Server kamen, ${sum("lost")} gingen` })}</figcaption>
      <div aria-hidden className="flex h-28 gap-1">
        {days.map((day) => (
          <div key={day.day} title={text({ en: `${label(day.day)}: ${day.joined} came, ${day.lost} went`, de: `${label(day.day)}: ${day.joined} gekommen, ${day.lost} gegangen` })} className="grid flex-1 grid-rows-[1fr_1fr] gap-px">
            <span className="flex items-end"><span className="w-full rounded-t-sm bg-primary" style={{ height: `${(day.joined / most) * 100}%` }} /></span>
            <span className="flex items-start"><span className="w-full rounded-b-sm bg-secondary" style={{ height: `${(day.lost / most) * 100}%` }} /></span>
          </div>
        ))}
      </div>
      <p aria-hidden className="mt-2 flex justify-between text-sm text-foreground/60"><span>{label(days[0].day)}</span><span>{text({ en: "orange came, violet went", de: "orange gekommen, violett gegangen" })}</span><span>{label(days[days.length - 1].day)}</span></p>
    </figure>
  )
}
