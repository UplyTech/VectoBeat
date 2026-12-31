"use client"

import { useEffect, useState, type ReactNode } from "react"
import { Check } from "lucide-react"
import { useDialogFocus } from "@/lib/hooks/useDialogFocus"
import { cn } from "@/lib/utils"

/** A button that opens a small box: at the button on computers, above the bottom edge on phones. */
export function Popover({ label, named, button, buttonClass, title, disabled, align = "left", up, children }: { label: string; /** The button already says the label. */ named?: boolean; button: ReactNode; buttonClass?: string; title?: boolean; disabled?: boolean; align?: "left" | "right"; up?: boolean; children: (_close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const box = useDialogFocus<HTMLDivElement>(open, close)

  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => !box.current?.parentElement?.contains(event.target as Node) && setOpen(false)
    document.addEventListener("pointerdown", outside)
    return () => document.removeEventListener("pointerdown", outside)
  }, [open, box])

  return (
    <span className="relative inline-flex">
      <button type="button" disabled={disabled} aria-haspopup="dialog" aria-expanded={open} aria-label={named ? undefined : label} title={title === false ? undefined : label} onClick={() => setOpen(!open)} className={buttonClass}>
        {button}
      </button>
      {open && (
        <div
          ref={box}
          role="dialog"
          aria-label={label}
          tabIndex={-1}
          className={cn(
            "fixed inset-x-3 bottom-[calc(var(--panel-dock,0px)+0.75rem)] z-[60] max-h-[70dvh] overflow-y-auto rounded-xl border border-border bg-[#2a1848] p-2 text-left text-base font-normal shadow-[0_18px_50px_rgba(0,0,0,0.65)] outline-none sm:absolute sm:inset-x-auto sm:w-72",
            up ? "sm:bottom-full sm:mb-2" : "sm:bottom-auto sm:top-full sm:mt-2",
            align === "right" ? "sm:right-0" : "sm:left-0",
          )}
        >
          {children(close)}
        </div>
      )}
    </span>
  )
}

export type Choice<V extends string> = { value: V; name: ReactNode; note?: ReactNode; picture?: ReactNode; disabled?: boolean }

/** One of several, chosen with one tap. */
export function Choices<V extends string>({ options, value, onPick }: { options: Array<Choice<V>>; value: V | null; onPick: (_value: V) => void }) {
  return (
    <ul>
      {options.map((option) => (
        <li key={option.value}>
          <button type="button" aria-pressed={option.value === value} disabled={option.disabled} onClick={() => onPick(option.value)} className="flex min-h-12 w-full items-center gap-3 rounded-lg px-3 py-2 text-left hover:bg-foreground/6 disabled:opacity-45">
            {option.picture}
            <span className="min-w-0 flex-1">
              <span className={cn("block truncate font-medium", option.value === value && "text-primary")}>{option.name}</span>
              {option.note && <span className="block text-sm text-foreground/65">{option.note}</span>}
            </span>
            {option.value === value && <Check aria-hidden size={18} className="shrink-0 text-primary" />}
          </button>
        </li>
      ))}
    </ul>
  )
}
