"use client"

/** Writes to the team. */
import { useId, useState } from "react"
import Link from "next/link"
import { useCommunity } from "@/components/community/use-community"
import { useText } from "@/lib/ui-language"

export function Write({ topic, guildId, server, owner, onSent }: { topic: string; guildId: string; server: string; owner: boolean; onSent: (_id: string) => Promise<void> }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const id = useId()
  const [message, setMessage] = useState("")
  const [withState, setWithState] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const send = async () => {
    setBusy(true)
    setFailed(null)
    try {
      const { id: ticket } = await ask<{ id: string }>("/api/support/chat", { method: "POST", data: { step: "open", topic, message, withState, guildId: owner ? guildId : undefined } })
      await onSent(ticket)
    } catch (error) {
      setFailed(problem(error))
      setBusy(false)
    }
  }
  return (
    <form className="mt-5" onSubmit={(event) => { event.preventDefault(); void send() }}>
      <label htmlFor={id} className="font-medium">{text({ en: "What happens, and what did you expect?", de: "Was passiert, und was hast du erwartet?" })}</label>
      <textarea id={id} required autoFocus rows={6} maxLength={4000} value={message} onChange={(event) => setMessage(event.target.value)} className="field mt-2 resize-y" />
      {owner && (
        <label className="mt-4 flex items-start gap-3">
          <input type="checkbox" checked={withState} onChange={(event) => setWithState(event.target.checked)} className="mt-1 size-5 shrink-0 accent-primary" />
          <span>
            {text({ en: `Send along how the bot is doing on ${server}`, de: `Mitschicken, wie es dem Bot auf ${server} geht` })}
            <span className="mt-0.5 block text-foreground/65">{text({ en: "Whether it is connected and playing, the volume, and how many people and songs there are. No titles and no names.", de: "Ob er verbunden ist und spielt, die Lautstärke und wie viele Leute und Lieder da sind. Keine Titel und keine Namen." })}</span>
          </span>
        </label>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy || !message.trim()} className="btn btn-flow disabled:opacity-50">{text({ en: "Send", de: "Abschicken" })}</button>
        <Link href="/privacy#kontakt" className="text-foreground/65 underline underline-offset-4 hover:text-primary">{text({ en: "What happens with it", de: "Was damit passiert" })}</Link>
      </div>
      {failed && <p role="alert" className="mt-4 text-amber-300">{failed}</p>}
    </form>
  )
}
