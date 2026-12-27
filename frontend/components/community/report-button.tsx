"use client"

import { useState, type FormEvent } from "react"
import { Flag } from "lucide-react"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { ReportKind } from "@/lib/community/moderation"
import { useText } from "@/lib/ui-language"
import { REPORT_WORDS } from "./report-words"
import { useCommunity } from "./use-community"

/** Stands at every text that people have written. */
export function ReportButton({ kind, id }: { kind: ReportKind; id: string }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [open, setOpen] = useState(false)
  const [state, setState] = useState<"ready" | "busy" | "sent">("ready")
  const [failed, setFailed] = useState<string | null>(null)

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const data = Object.fromEntries(new FormData(event.currentTarget))
    setState("busy")
    setFailed(null)
    try {
      await ask("/api/community/reports", { method: "POST", data: { ...data, kind, id } })
      setState("sent")
      setOpen(false)
    } catch (error) {
      setFailed(problem(error))
      setState("ready")
    }
  }

  if (state === "sent") return <span role="status" className="inline-flex min-h-9 items-center text-foreground/65">{text({ en: "Reported, we will take a look.", de: "Gemeldet, wir sehen es uns an." })}</span>
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-9 items-center gap-1.5 text-foreground/60 hover:text-foreground">
        <Flag size={15} aria-hidden /> {text({ en: "Report", de: "Melden" })}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display text-2xl font-extrabold">{text({ en: "What is wrong with it?", de: "Was stimmt damit nicht?" })}</DialogTitle>
            <DialogDescription className="text-[15px]">{text({ en: "Somebody from the team reads it. Whoever wrote the text does not learn who reported it.", de: "Jemand vom Team liest es. Wer den Text geschrieben hat, erfährt nicht, von wem die Meldung kommt." })}</DialogDescription>
          </DialogHeader>
          <form onSubmit={(event) => void send(event)} className="grid gap-3">
            {Object.entries(REPORT_WORDS).map(([reason, words], index) => (
              <label key={reason} className="flex min-h-9 items-center gap-3">
                <input type="radio" name="reason" value={reason} defaultChecked={index === 0} className="size-4 accent-primary" /> {text(words)}
              </label>
            ))}
            <label className="mt-1 grid gap-1.5 font-medium">
              {text({ en: "Anything else? (optional)", de: "Noch etwas dazu? (freiwillig)" })}
              <textarea name="note" rows={2} maxLength={500} className="field" />
            </label>
            {failed && <p role="alert" className="text-amber-300">{failed}</p>}
            <button type="submit" disabled={state === "busy"} className="btn btn-flow justify-self-start disabled:opacity-60">{text({ en: "Send report", de: "Meldung senden" })}</button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
