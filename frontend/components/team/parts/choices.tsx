"use client"

/** Choice and search. */
import { useEffect, useState, type FormEvent, type ReactNode } from "react"
import { Search } from "lucide-react"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** A few choices next to each other. The chosen one is underlined, not boxed. */
export function Choices<V extends string>({ label, value, options, onChange }: { label: string; value: V; options: Array<{ value: V; label: string; count?: number }>; onChange: (_value: V) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-x-5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
          className={cn("min-h-10 border-b-2 font-medium", option.value === value ? "border-primary text-foreground" : "border-transparent text-foreground/60 hover:text-foreground")}
        >
          {option.label}
          {option.count ? <span className="ml-1.5 tabular-nums text-foreground/60">{option.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

/** Searches when Enter is pressed or typing pauses. */
export function SearchField({ label, value, onChange }: { label: string; value: string; onChange: (_value: string) => void }) {
  const [draft, setDraft] = useState(value)
  useEffect(() => {
    if (draft === value) return
    const timer = window.setTimeout(() => onChange(draft), 350)
    return () => window.clearTimeout(timer)
  }, [draft, value, onChange])
  const submit = (event: FormEvent) => {
    event.preventDefault()
    onChange(draft)
  }
  return (
    <form role="search" onSubmit={submit} className="relative min-w-0 flex-1 basis-64">
      <Search aria-hidden size={17} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/55" />
      <input type="search" aria-label={label} placeholder={label} value={draft} onChange={(event) => setDraft(event.target.value)} className="field pl-10" />
    </form>
  )
}

export function Pages({ page, pages, onChange }: { page: number; pages: number; onChange: (_page: number) => void }) {
  const text = useText()
  if (pages < 2) return null
  return (
    <nav aria-label={text({ en: "Pages", de: "Seiten" })} className="mt-6 flex items-center gap-4">
      <button type="button" disabled={page === 0} onClick={() => onChange(page - 1)} className="btn btn-sm btn-line disabled:opacity-40">{text({ en: "Newer", de: "Neuere" })}</button>
      <span className="tabular-nums text-foreground/65">{text({ en: `${page + 1} of ${pages}`, de: `${page + 1} von ${pages}` })}</span>
      <button type="button" disabled={page + 1 >= pages} onClick={() => onChange(page + 1)} className="btn btn-sm btn-line disabled:opacity-40">{text({ en: "Older", de: "Ältere" })}</button>
    </nav>
  )
}

/** A button that asks once more in its own place before something happens that cannot be taken back. */
export function SureButton({ children, question, yes, onYes, disabled, className = "btn btn-sm btn-line" }: { children: ReactNode; question: string; yes: string; onYes: () => unknown; disabled?: boolean; className?: string }) {
  const text = useText()
  const [asking, setAsking] = useState(false)
  if (!asking) return <button type="button" disabled={disabled} onClick={() => setAsking(true)} className={cn(className, "disabled:opacity-50")}>{children}</button>
  return (
    <span role="group" aria-label={question} className="flex flex-wrap items-center gap-2.5">
      <span>{question}</span>
      <button type="button" autoFocus onClick={() => { setAsking(false); void onYes() }} className="btn btn-sm bg-red-600 text-white hover:bg-red-500">{yes}</button>
      <button type="button" onClick={() => setAsking(false)} className="btn btn-sm btn-line">{text({ en: "No", de: "Nein" })}</button>
    </span>
  )
}
