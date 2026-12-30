"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { Check, TriangleAlert, Undo2, X } from "lucide-react"
import { useText } from "@/lib/ui-language"

type Undo = () => unknown
type Note = { id: number; message: string; undo?: Undo; failed?: boolean }
type Say = (message: string, undo?: Undo) => void
type Notes = { say: Say; complain: (message: string) => void }

const SECONDS = 8
const UndoContext = createContext<Notes>({ say: () => undefined, complain: () => undefined })

/**
 * Confirmation after something was saved: `const { say } = useUndo()`, then `say("Saved", () => putBack())`.
 * `complain("Did not work")` shows a failure in the same place.
 * Both go away after 8 seconds, but not while the pointer or the focus is on them.
 */
export const useUndo = () => useContext(UndoContext)

export function UndoProvider({ children }: { children: ReactNode }) {
  const text = useText()
  const [note, setNote] = useState<Note | null>(null)
  const [held, setHeld] = useState(false)
  const count = useRef(0)

  const show = useCallback((next: Omit<Note, "id">) => {
    count.current += 1
    setHeld(false)
    setNote({ ...next, id: count.current })
  }, [])
  const notes = useMemo<Notes>(() => ({ say: (message, undo) => show({ message, undo }), complain: (message) => show({ message, failed: true }) }), [show])

  useEffect(() => {
    if (!note || held) return
    const timer = window.setTimeout(() => setNote(null), SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [note, held])

  const undo = () => {
    const back = note?.undo
    setNote(null)
    void back?.()
  }

  return (
    <UndoContext.Provider value={notes}>
      {children}
      {/* Always in the page, so that screen readers read out what appears in it. */}
      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(var(--panel-dock,0px)+0.75rem)] z-[70] flex justify-center px-3">
        {note && (
          <div
            key={note.id}
            onPointerEnter={() => setHeld(true)}
            onPointerLeave={() => setHeld(false)}
            onFocus={() => setHeld(true)}
            onBlur={() => setHeld(false)}
            className="pointer-events-auto flex max-w-full items-center gap-3 rounded-xl border border-border bg-[#2a1848] py-1.5 pl-4 pr-1.5 shadow-[0_12px_40px_rgba(0,0,0,0.6)]"
          >
            {note.failed ? <TriangleAlert aria-hidden size={18} className="shrink-0 text-amber-400" /> : <Check aria-hidden size={18} className="shrink-0 text-emerald-400" />}
            <span className="min-w-0 py-1.5">{note.message}</span>
            {note.undo && (
              <button type="button" onClick={undo} className="flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-3 font-semibold text-primary hover:bg-foreground/6 sm:min-h-9">
                <Undo2 aria-hidden size={17} /> {text({ en: "Undo", de: "Rückgängig" })}
              </button>
            )}
            <button type="button" onClick={() => setNote(null)} aria-label={text({ en: "Close", de: "Schließen" })} className="flex size-11 shrink-0 items-center justify-center rounded-lg text-foreground/60 hover:bg-foreground/6 hover:text-foreground sm:size-9">
              <X size={17} />
            </button>
          </div>
        )}
      </div>
    </UndoContext.Provider>
  )
}
