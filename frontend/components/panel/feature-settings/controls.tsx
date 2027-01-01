"use client"

/** Text, colour and sliders. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { cn } from "@/lib/utils"

/** One of several answers, next to each other. */
export function Choice({ on, disabled, onClick, children }: { on: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} disabled={disabled} onClick={onClick} className={cn("min-h-11 rounded-md border px-3.5 text-base disabled:opacity-50 sm:min-h-9", on ? "border-primary bg-primary/15 text-primary" : "border-border text-foreground/75 hover:border-foreground/40")}>
      {children}
    </button>
  )
}

/** Saved when the field is left or Enter is pressed, not on every key. */
export function TextSetting({ id, value, placeholder, maxLength, disabled = false, type = "text", onCommit }: { id: string; value: string; placeholder?: string; maxLength: number; disabled?: boolean; type?: "text" | "url" | "email"; onCommit: (value: string) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return <input id={id} type={type} value={draft} placeholder={placeholder} maxLength={maxLength} disabled={disabled} aria-describedby={`${id}-hint`} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === "Enter" && event.currentTarget.blur()} onBlur={() => draft.trim() !== value && onCommit(draft.trim())} className="field disabled:opacity-50" />
}

export function LongTextSetting({ id, value, maxLength, onCommit }: { id: string; value: string; maxLength: number; onCommit: (value: string) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  return <textarea id={id} rows={3} value={draft} maxLength={maxLength} aria-describedby={`${id}-hint`} onChange={(event) => setDraft(event.target.value)} onBlur={() => draft.trim() !== value && onCommit(draft.trim())} className="field" />
}

/** Saved when the handle is let go. */
export function SliderSetting({ id, value, min, max, step, disabled = false, show, onCommit }: { id: string; value: number; min: number; max: number; step: number; disabled?: boolean; show: (value: number) => string; onCommit: (value: number) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => setDraft(value), [value])
  const commit = () => draft !== value && onCommit(draft)
  return (
    <span className="grid gap-1">
      <input id={id} type="range" min={min} max={max} step={step} value={draft} disabled={disabled} aria-describedby={`${id}-hint`} aria-valuetext={show(draft)} onChange={(event) => setDraft(Number(event.target.value))} onPointerUp={commit} onKeyUp={commit} onBlur={commit} className="slider w-full" style={{ "--fill": `${((draft - min) / (max - min)) * 100}%` } as CSSProperties} />
      <span className="text-right tabular-nums">{show(draft)}</span>
    </span>
  )
}

/** The picker reports every step on the way to a colour. The last one is saved. */
export function ColourSetting({ id, value, disabled, onCommit }: { id: string; value: string; disabled: boolean; onCommit: (value: string) => void }) {
  const [draft, setDraft] = useState(value)
  const commit = useRef(onCommit)
  useEffect(() => {
    commit.current = onCommit
  })
  useEffect(() => setDraft(value), [value])
  useEffect(() => {
    if (draft.toUpperCase() === value.toUpperCase()) return
    const timer = window.setTimeout(() => commit.current(draft.toUpperCase()), 600)
    return () => window.clearTimeout(timer)
  }, [draft, value])
  return (
    <span className="flex items-center gap-3">
      <code className="font-mono text-foreground/70">{draft.toUpperCase()}</code>
      <input id={id} type="color" aria-describedby={`${id}-hint`} value={draft} disabled={disabled} onChange={(event) => setDraft(event.target.value)} className="h-11 w-16 cursor-pointer rounded-lg border border-border bg-transparent p-1 disabled:opacity-50" />
    </span>
  )
}
