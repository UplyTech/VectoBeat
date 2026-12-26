"use client"

import type { ReactNode } from "react"
import { X } from "lucide-react"
import { useDialogFocus } from "@/lib/hooks/useDialogFocus"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** A box over the page: in the middle on computers, from the bottom edge on phones. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const text = useText()
  const box = useDialogFocus<HTMLDivElement>(true, onClose)
  return (
    <div className="fixed inset-0 z-[75] flex items-end justify-center bg-black/65 sm:items-center sm:p-6" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="max-h-[90dvh] w-full max-w-xl overflow-y-auto rounded-t-2xl border border-border bg-[#17131c] p-5 outline-none sm:rounded-2xl sm:p-6">
        <div className="mb-5 flex items-center justify-between gap-4">
          <h2 className="text-2xl font-extrabold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={text({ en: "Close", de: "Schließen" })} className="-mr-2 flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground/65 hover:bg-foreground/6 hover:text-foreground">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** One of a few, side by side. */
export function Segments<V extends string>({ label, options, value, onPick, className }: { label: string; options: Array<{ value: V; name: string }>; value: V; onPick: (_value: V) => void; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cn("inline-flex max-w-full rounded-lg border border-border bg-card p-1", className)}>
      {options.map((option) => (
        <button key={option.value} type="button" aria-pressed={option.value === value} onClick={() => onPick(option.value)} className={cn("min-h-10 rounded-md px-4 font-semibold", option.value === value ? "bg-foreground/12" : "text-foreground/65 hover:text-foreground")}>
          {option.name}
        </button>
      ))}
    </div>
  )
}
