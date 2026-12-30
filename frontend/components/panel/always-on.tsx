"use client"

import { useEffect, useState } from "react"
import { useCommunity } from "@/components/community/use-community"
import { useText } from "@/lib/ui-language"
import { Block } from "./ui"

type Answer = { offered: boolean; state: "none" | "waiting" | "granted" | "declined" }

/** Until plans are sold, a free server can ask for the bot around the clock. Gone afterwards, it then comes with Starter. */
export function AlwaysOnAsk({ guildId }: { guildId: string }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [writing, setWriting] = useState(false)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  useEffect(() => {
    let here = true
    ask<Answer>("/api/support/always-on", { data: { guildId } }).then((value) => here && setAnswer(value), () => undefined)
    return () => void (here = false)
  }, [ask, guildId])
  if (!answer?.offered) return null
  const send = async () => {
    setBusy(true)
    setFailed(null)
    try {
      setAnswer(await ask<Answer>("/api/support/always-on", { method: "POST", data: { guildId, reason } }))
      setWriting(false)
    } catch (error) {
      setFailed(problem(error))
    }
    setBusy(false)
  }
  return (
    <Block title={text({ en: "The bot around the clock", de: "Der Bot rund um die Uhr" })}>
      {answer.state === "granted" ? (
        <p>{text({ en: "It is on. The bot stays in the channel, also when nobody is there, until plans go on sale.", de: "Ist an. Der Bot bleibt im Kanal, auch wenn niemand da ist, bis es Pläne zu kaufen gibt." })}</p>
      ) : answer.state === "waiting" ? (
        <p>{text({ en: "Your request is with us. We write to you on Discord as soon as it is decided.", de: "Deine Anfrage ist bei uns. Sobald es entschieden ist, schreiben wir dir auf Discord." })}</p>
      ) : (
        <>
          <p className="max-w-[62ch] text-foreground/80">{answer.state === "declined" ? text({ en: "Last time we said no. If something has changed, ask again.", de: "Beim letzten Mal haben wir Nein gesagt. Hat sich etwas geändert, frag noch einmal." }) : text({ en: "Plans are not on sale yet. Until then we switch it on for free if you tell us what you need it for.", de: "Pläne gibt es noch nicht zu kaufen. Bis dahin schalten wir es kostenlos frei, wenn du uns sagst, wofür du es brauchst." })}</p>
          {writing ? (
            <form className="mt-4 grid max-w-xl gap-3" onSubmit={(event) => { event.preventDefault(); void send() }}>
              <label className="grid gap-1.5 font-medium">{text({ en: "What do you need it for?", de: "Wofür brauchst du es?" })}<textarea required autoFocus rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} className="field" /></label>
              <button type="submit" disabled={busy || !reason.trim()} className="btn btn-flow justify-self-start disabled:opacity-50">{text({ en: "Send request", de: "Anfrage abschicken" })}</button>
            </form>
          ) : (
            <button type="button" onClick={() => setWriting(true)} className="btn btn-line mt-4">{text({ en: "Ask for around the clock", de: "Rund um die Uhr anfragen" })}</button>
          )}
        </>
      )}
      {failed && <p role="alert" className="mt-3 text-amber-300">{failed}</p>}
    </Block>
  )
}
