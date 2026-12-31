"use client"

import { useState } from "react"
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts"
import type { AnalyticsOverview } from "@/lib/metrics"
import { useLocale, useText } from "@/lib/ui-language"
import { AXIS, ChartFigure, ChartTip, Choice, GRID, ORANGE, useMounted } from "./chart"
import { readSamples, timeTicks, valueTicks, type BotMeasure } from "./data"

/** The latest samples of the bot, one measure at a time. */
export function BotChart({ history }: { history: AnalyticsOverview["botHistory"] }) {
  const text = useText()
  const locale = useLocale()
  const mounted = useMounted()
  const [chosen, setChosen] = useState<BotMeasure>("music")

  const measures = [
    { id: "music" as const, name: text({ en: "Music running", de: "Musik läuft" }), unit: text({ en: "servers with music", de: "Server mit Musik" }) },
    { id: "servers" as const, name: text({ en: "Servers", de: "Server" }), unit: text({ en: "servers", de: "Server" }) },
    { id: "response" as const, name: text({ en: "Response time", de: "Antwortzeit" }), unit: "ms" },
  ]
    .map((measure) => ({ ...measure, points: readSamples(history, measure.id) }))
    .filter((measure) => measure.points.length > 0)
  const active = measures.find((measure) => measure.id === chosen) ?? measures[0]
  if (!active) return null

  const { points, id } = active
  const number = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 0 })
  const from = points[0].at
  const to = points[points.length - 1].at
  const long = to - from > 36 * 3_600_000
  const clock = (at: number) => new Date(at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })
  const day = (at: number) => new Date(at).toLocaleDateString(locale, { day: "numeric", month: "short" })
  const moment = (at: number) => (new Date(from).toDateString() === new Date(to).toDateString() ? clock(at) : `${day(at)}, ${clock(at)}`)

  const values = points.map((point) => point.value)
  const low = number(Math.min(...values))
  const high = number(Math.max(...values))
  const ticks = valueTicks(Math.max(...values))
  const last = number(values[values.length - 1])
  const average = number(values.reduce((sum, value) => sum + value, 0) / values.length)
  const summaries = {
    music: text({ en: `Servers with music at the same time: ${high} at the most, ${last} at the last measurement.`, de: `Server mit Musik zur gleichen Zeit: höchstens ${high}, bei der letzten Messung ${last}.` }),
    servers: low === high ? text({ en: `Number of servers: ${last}, unchanged over the whole time.`, de: `Anzahl der Server: ${last}, die ganze Zeit unverändert.` }) : text({ en: `Number of servers: between ${low} and ${high}, now ${last}.`, de: `Anzahl der Server: zwischen ${low} und ${high}, zuletzt ${last}.` }),
    response: low === high ? text({ en: `The bot answered in ${last} ms every time.`, de: `Der Bot hat jedes Mal in ${last} ms geantwortet.` }) : text({ en: `The bot answered in ${average} ms on average. Fastest ${low} ms, slowest ${high} ms.`, de: `Der Bot hat im Schnitt in ${average} ms geantwortet. Am schnellsten in ${low} ms, am langsamsten in ${high} ms.` }),
  }

  return (
    <div className="px-4 py-7 sm:px-8 sm:py-9">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <h3 className="text-xl font-semibold">{text({ en: "The latest measurements", de: "Die letzten Messungen" })}</h3>
          <p className="mt-1 min-h-6 text-foreground/65">{mounted && text({ en: `${points.length} measurements, ${moment(from)} to ${moment(to)}`, de: `${points.length} Messungen, ${moment(from)} bis ${moment(to)}` })}</p>
        </div>
        <Choice label={text({ en: "What the chart shows", de: "Was das Diagramm zeigt" })} options={measures} value={id} onChange={setChosen} />
      </div>
      <ChartFigure summary={summaries[id]} head={[text({ en: "Time", de: "Zeit" }), id === "response" ? text({ en: "Response time in ms", de: "Antwortzeit in ms" }) : active.unit]} rows={mounted ? [...points].reverse().map((point) => [moment(point.at), number(point.value)]) : []}>
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={points} margin={{ top: 12, right: 12, bottom: 0, left: 0 }} title={`${active.name}. ${summaries[id]}`}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="at" type="number" scale="time" domain={[from, to]} ticks={timeTicks(from, to)} tickFormatter={long ? day : clock} tick={AXIS} tickLine={false} tickMargin={10} axisLine={{ stroke: GRID }} height={34} />
              <YAxis domain={[0, ticks[ticks.length - 1]]} ticks={ticks} tickFormatter={number} tick={AXIS} tickLine={false} axisLine={false} width={id === "response" ? 48 : 40} />
              <Tooltip
                isAnimationActive={false}
                cursor={{ stroke: "rgb(255 255 255 / 0.35)" }}
                content={({ active: open, payload }) => {
                  const point = payload?.[0]?.payload as { at: number; value: number } | undefined
                  return open && point ? <ChartTip title={moment(point.at)} rows={[{ value: number(point.value), name: active.unit }]} /> : null
                }}
              />
              <Area dataKey="value" type={id === "response" ? "linear" : "stepAfter"} stroke={ORANGE} strokeWidth={2} fill={ORANGE} fillOpacity={0.12} dot={false} activeDot={{ r: 5, stroke: "#070707", strokeWidth: 2 }} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </ChartFigure>
    </div>
  )
}
