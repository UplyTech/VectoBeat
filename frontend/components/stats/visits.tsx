"use client"

import { useState } from "react"
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import type { AnalyticsOverview } from "@/lib/metrics"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { AXIS, ChartFigure, ChartTip, Choice, GRID, GROUND, useMounted, VIOLET } from "./chart"
import { readVisits, valueTicks, type VisitPoint } from "./data"

/** Pages opened on the website, per month or per day. A single bar is no chart, so one period alone becomes a number. */
export function Visits({ data }: { data: AnalyticsOverview }) {
  const text = useText()
  const locale = useLocale()
  const mounted = useMounted()
  const [chosen, setChosen] = useState<"month" | "day">("month")

  const months = readVisits(data.userGrowthData, "month", data.updatedAt)
  const days = readVisits(data.streamsData, "day", data.updatedAt)
  const views = [
    { id: "month" as const, name: text({ en: "Per month", de: "Pro Monat" }), points: months },
    { id: "day" as const, name: text({ en: "Per day", de: "Pro Tag" }), points: days },
  ].filter((view) => view.points.length >= 2)
  const active = views.find((view) => view.id === chosen) ?? views[0]

  const number = (value: number) => value.toLocaleString(locale)
  const show = (date: string, options: Intl.DateTimeFormatOptions) => new Date(date).toLocaleDateString(locale, { ...options, timeZone: "UTC" })
  const latest = months.at(-1)

  if (!active) {
    if (!latest) return null
    const month = show(latest.date, { month: "long", year: "numeric" })
    return (
      <p className="mt-6">
        <span className="font-display block text-[2.6rem] font-extrabold leading-none sm:text-6xl">{number(latest.views)}</span>
        <span className="mt-3 block max-w-[44ch] text-lg text-foreground/75">
          {latest.visitors > 0
            ? text({ en: `pages opened in ${month} so far, by ${number(latest.visitors)} different visitors`, de: `Seiten wurden im ${month} bisher geöffnet, von ${number(latest.visitors)} verschiedenen Besuchern` })
            : text({ en: `pages opened in ${month} so far`, de: `Seiten wurden im ${month} bisher geöffnet` })}
        </span>
      </p>
    )
  }

  const { id, points } = active
  const long = (date: string) => show(date, id === "month" ? { month: "long", year: "numeric" } : { day: "numeric", month: "long" })
  const short = (date: string) => show(date, id === "month" ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" })
  const total = number(points.reduce((sum, point) => sum + point.views, 0))
  const best = points.reduce((top, point) => (point.views > top.views ? point : top))
  const ticks = valueTicks(best.views)
  const withVisitors = points.some((point) => point.visitors > 0)
  const opened = text({ en: "pages opened", de: "Seiten geöffnet" })
  const visitors = text({ en: "different visitors", de: "verschiedene Besucher" })
  const summary =
    id === "month"
      ? text({ en: `${total} pages opened since ${long(points[0].date)}. The strongest month was ${long(best.date)} with ${number(best.views)}.`, de: `Seit ${long(points[0].date)} wurden ${total} Seiten geöffnet. Der stärkste Monat war ${long(best.date)} mit ${number(best.views)}.` })
      : text({ en: `${total} pages opened since ${long(points[0].date)}. The strongest day was ${long(best.date)} with ${number(best.views)}.`, de: `Seit dem ${long(points[0].date)} wurden ${total} Seiten geöffnet. Der stärkste Tag war der ${long(best.date)} mit ${number(best.views)}.` })

  return (
    <div className={cn("mt-7 rounded-2xl px-4 py-6 sm:px-8 sm:py-8", GROUND)}>
      <Choice label={text({ en: "Period", de: "Zeitraum" })} options={views} value={id} onChange={setChosen} />
      <ChartFigure
        summary={summary}
        head={[id === "month" ? text({ en: "Month", de: "Monat" }) : text({ en: "Day", de: "Tag" }), opened, ...(withVisitors ? [visitors] : [])]}
        rows={[...points].reverse().map((point) => [long(point.date), number(point.views), ...(withVisitors ? [number(point.visitors)] : [])])}
      >
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={points} margin={{ top: 12, right: 4, bottom: 0, left: 0 }} barCategoryGap={2} title={summary}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="date" tickFormatter={short} tick={AXIS} tickLine={false} tickMargin={10} axisLine={{ stroke: GRID }} height={34} minTickGap={22} />
              <YAxis domain={[0, ticks[ticks.length - 1]]} ticks={ticks} tickFormatter={number} tick={AXIS} tickLine={false} axisLine={false} width={56} />
              <Tooltip
                isAnimationActive={false}
                cursor={{ fill: "rgb(255 255 255 / 0.06)" }}
                content={({ active: open, payload }) => {
                  const point = payload?.[0]?.payload as VisitPoint | undefined
                  return open && point ? <ChartTip title={long(point.date)} rows={[{ value: number(point.views), name: opened }, ...(point.visitors > 0 ? [{ value: number(point.visitors), name: visitors }] : [])]} /> : null
                }}
              />
              <Bar dataKey="views" fill={VIOLET} maxBarSize={24} radius={[4, 4, 0, 0]} activeBar={{ fill: "#c3a0ff" }} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </ChartFigure>
    </div>
  )
}
