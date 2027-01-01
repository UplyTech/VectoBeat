"use client"

/** The conversation with the team. */
import { useEffect, useRef, useState } from "react"
import { ArrowLeft } from "lucide-react"
import { useCommunity } from "@/components/community/use-community"
import type { MyTicket } from "@/lib/support/customer"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { ago } from "../when"

export const LOOK_EVERY = 12_000

export function Conversation({ ticket, onSent, onNew }: { ticket: MyTicket; onSent: () => Promise<unknown>; onNew: () => void }) {
  const text = useText()
  const locale = useLocale()
  const { ask, problem } = useCommunity()
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const end = useRef<HTMLLIElement>(null)
  const count = ticket.messages.length
  const before = useRef(count)
  useEffect(() => {
    // Only new words move the page, not the first look at an old conversation.
    if (count > before.current) end.current?.scrollIntoView({ block: "nearest", behavior: "smooth" })
    before.current = count
  }, [count])
  const answered = ticket.messages.some((message) => message.team)
  const send = async () => {
    setBusy(true)
    setFailed(null)
    try {
      await ask("/api/support/chat", { method: "POST", data: { step: "reply", id: ticket.id, message: draft } })
      setDraft("")
      await onSent()
    } catch (error) {
      setFailed(problem(error))
    }
    setBusy(false)
  }
  return (
    <section>
      <button type="button" onClick={onNew} className="mb-5 inline-flex min-h-10 items-center gap-2 text-foreground/70 hover:text-primary"><ArrowLeft aria-hidden size={17} /> {text({ en: "Ask something else", de: "Etwas anderes fragen" })}</button>
      <ol aria-live="polite" className="space-y-5">
        {ticket.messages.map((message, index) => (
          <li key={message.id} ref={index === count - 1 ? end : undefined} className={cn("max-w-[88%] rounded-2xl px-4 py-3 sm:max-w-[75%]", message.team ? "rounded-bl-sm bg-[#2a1156]" : "ml-auto rounded-br-sm bg-foreground/10")}>
            <p className="whitespace-pre-wrap break-words">{message.body}</p>
            <p className="mt-1 text-sm text-foreground/60">{message.team ? message.name || "VectoBeat" : text({ en: "You", de: "Du" })}, {ago(message.at, locale)}</p>
          </li>
        ))}
      </ol>
      {!answered && ticket.open && <p className="mt-6 text-foreground/70">{text({ en: "We have it. The answer appears here, you can close the page in the meantime.", de: "Ist angekommen. Die Antwort erscheint hier, du kannst die Seite solange zumachen." })}</p>}
      {!ticket.open && <p className="mt-6 text-foreground/70">{text({ en: "This question is solved. Write again and it is open once more.", de: "Diese Frage ist gelöst. Schreib noch einmal, dann ist sie wieder offen." })}</p>}
      <form className="mt-5 flex items-end gap-3" onSubmit={(event) => { event.preventDefault(); void send() }}>
        <textarea aria-label={text({ en: "Your message", de: "Deine Nachricht" })} rows={2} maxLength={4000} value={draft} onChange={(event) => setDraft(event.target.value)} className="field min-w-0 flex-1 resize-y" />
        <button type="submit" disabled={busy || !draft.trim()} className="btn btn-flow shrink-0 disabled:opacity-50">{text({ en: "Send", de: "Senden" })}</button>
      </form>
      {failed && <p role="alert" className="mt-3 text-amber-300">{failed}</p>}
    </section>
  )
}
