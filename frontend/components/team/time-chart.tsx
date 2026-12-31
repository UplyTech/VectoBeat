"use client"

import { useId } from "react"
import { useLocale, useText } from "@/lib/ui-language"

type Point = { at: string; value: number | null | undefined }

/** One figure over time on a scale of its own, with the latest value in large. */
export function TimeChart({ title, points, show, top = 0 }: { title: string; points: Point[]; show: (_value: number) => string; top?: number }) {
  const text = useText()
  const locale = useLocale()
  const id = useId()
  const known = points.flatMap((point) => (typeof point.value === "number" && Number.isFinite(point.value) ? [{ at: point.at, value: point.value }] : []))
  const last = known.at(-1)
  const most = Math.max(top, 1, ...known.map((point) => point.value))
  const x = (i: number) => (known.length < 2 ? 0 : (i / (known.length - 1)) * 400)
  const y = (value: number) => 96 - (value / most) * 92
  const when = (at: string) => new Date(at).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="font-sans font-semibold tracking-normal">{title}</h3>
      {known.length < 2 || !last ? (
        <p className="mt-2 text-foreground/65">{text({ en: "No measurements yet.", de: "Noch keine Messwerte." })}</p>
      ) : (
        <>
          <p className="mt-1 font-display text-3xl font-extrabold tabular-nums">{show(last.value)}</p>
          <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3">
            <svg viewBox="0 0 400 100" preserveAspectRatio="none" className="h-28 w-full" role="img" aria-label={text({ en: `${title}, now ${show(last.value)}, highest ${show(Math.max(...known.map((point) => point.value)))}`, de: `${title}, jetzt ${show(last.value)}, höchstens ${show(Math.max(...known.map((point) => point.value)))}` })}>
              {[4, 96].map((line) => <line key={line} x1="0" x2="400" y1={line} y2={line} stroke="currentColor" strokeOpacity="0.18" vectorEffect="non-scaling-stroke" />)}
              <polyline points={known.map((point, i) => `${x(i)},${y(point.value)}`).join(" ")} fill="none" stroke="var(--primary)" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
            </svg>
            <span aria-hidden className="flex flex-col justify-between text-sm tabular-nums text-foreground/60"><span>{show(most)}</span><span>{show(0)}</span></span>
          </div>
          <p className="mt-2 flex justify-between text-sm text-foreground/60"><time dateTime={known[0].at}>{when(known[0].at)}</time><time dateTime={last.at}>{when(last.at)}</time></p>
        </>
      )}
    </section>
  )
}
