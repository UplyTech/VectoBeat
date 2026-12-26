"use client"

import { useSyncExternalStore, type ReactNode } from "react"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

export const AXIS = { fontSize: 14, fill: "rgb(255 255 255 / 0.68)" }
export const GRID = "rgb(255 255 255 / 0.1)"
export const ORANGE = "#ff8a1e"
export const VIOLET = "#a874ff"
/** Opaque, so that the drawn level bars of the page background never stand behind a real chart. */
export const GROUND = "border border-border bg-[#0d0a12]"

const subscribe = () => () => undefined
/** Times depend on the reader's time zone, so they appear once the page runs in the browser. */
export const useMounted = () => useSyncExternalStore(subscribe, () => true, () => false)

export function Choice<K extends string>({ label, options, value, onChange }: { label: string; options: Array<{ id: K; name: string }>; value: K; onChange: (id: K) => void }) {
  if (options.length < 2) return null
  return (
    <div role="group" aria-label={label} className="inline-flex max-w-full rounded-lg border border-border bg-card p-1">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          aria-pressed={value === option.id}
          onClick={() => onChange(option.id)}
          className={cn("min-h-11 rounded-md px-3 text-[15px] font-semibold leading-tight transition-colors sm:px-4", value === option.id ? "bg-foreground/12 text-foreground" : "text-foreground/65 hover:text-foreground")}
        >
          {option.name}
        </button>
      ))}
    </div>
  )
}

export function ChartTip({ title, rows }: { title: string; rows: Array<{ value: string; name: string; color?: string }> }) {
  return (
    <div className="rounded-lg border border-foreground/20 bg-[#121017] px-3.5 py-2.5 text-[15px]">
      <p className="text-foreground/70">{title}</p>
      {rows.map((row) => (
        <p key={row.name} className="mt-1 flex items-center gap-2">
          {row.color && <span className="h-0.5 w-3.5 rounded-full" style={{ background: row.color }} />}
          <strong className="font-semibold">{row.value}</strong>
          <span className="text-foreground/70">{row.name}</span>
        </p>
      ))}
    </div>
  )
}

/** Chart, one sentence that says the same, and the numbers as a table. */
export function ChartFigure({ summary, head, rows, children }: { summary: string; head: string[]; rows: string[][]; children: ReactNode }) {
  const text = useText()
  return (
    <figure className="mt-6">
      <div className="h-64 sm:h-80 [&_.recharts-surface:focus-visible]:outline-2 [&_.recharts-surface:focus-visible]:outline-primary">{children}</div>
      <figcaption className="mt-4 max-w-[64ch] text-lg text-foreground/80">{summary}</figcaption>
      <details className="mt-2">
        <summary className="inline-flex min-h-11 cursor-pointer items-center text-foreground/65 underline underline-offset-4 hover:text-foreground">{text({ en: "Show the numbers as a table", de: "Zahlen als Tabelle zeigen" })}</summary>
        <div className="mt-2 max-h-72 max-w-xl overflow-y-auto rounded-lg border border-border" tabIndex={0} role="region" aria-label={head.join(", ")}>
          <table className="w-full text-left tabular-nums">
            <thead className="sticky top-0 bg-card">
              <tr>
                {head.map((name) => (
                  <th key={name} scope="col" className="px-4 py-2.5 font-semibold">{name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-t border-border/70">
                  {row.map((cell, j) => (
                    <td key={j} className="px-4 py-2 text-foreground/80">{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </figure>
  )
}
