"use client"

import { useCallback, useEffect, useState } from "react"
import { useCommunity } from "@/components/community/use-community"
import type { AccessView } from "@/lib/support/access"
import { useLocale, useText } from "@/lib/ui-language"
import { ago } from "./when"

const useAccess = (guildId: string) => {
  const { ask, problem } = useCommunity()
  const [view, setView] = useState<AccessView | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  useEffect(() => {
    let here = true
    ask<AccessView>("/api/support/access", { data: { guildId } }).then((answer) => here && setView(answer), () => undefined)
    return () => void (here = false)
  }, [ask, guildId])
  const decide = useCallback(async (fields: Record<string, unknown>) => {
    setBusy(true)
    setFailed(null)
    try {
      setView(await ask<AccessView>("/api/support/access", { method: "POST", data: { guildId, ...fields } }))
    } catch (error) {
      setFailed(problem(error))
    }
    setBusy(false)
  }, [ask, guildId, problem])
  return { view, busy, failed, decide }
}

/** Our team may look into this panel only when somebody here says yes. This is where they say it, and where they see who has looked. */
export function AccessBlock({ guildId }: { guildId: string }) {
  const text = useText()
  const locale = useLocale()
  const { view, busy, failed, decide } = useAccess(guildId)
  if (!view) return null
  const when = (at: string) => new Date(at).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })
  const quiet = !view.requests.length && !view.open.length
  return (
    <section className="mb-10 max-w-3xl">
      {view.requests.map((request) => (
        <div key={request.id} className="mb-5 rounded-xl border border-primary/60 bg-[#1c1108] p-5 sm:p-6">
          <h2 className="font-sans text-xl font-semibold tracking-normal">{text({ en: `${request.name} from our support would like to look into this panel`, de: `${request.name} vom Support möchte in dieses Panel sehen` })}</h2>
          <p className="mt-2 max-w-[62ch] text-foreground/80">{text({ en: "That shows your settings, the DJ roles and what is playing. Nothing can be changed, and passwords and addresses of other services stay hidden. You see every look here and can end it at any time.", de: "Zu sehen sind deine Einstellungen, die DJ-Rollen und was gerade läuft. Ändern lässt sich nichts, und Passwörter und Adressen anderer Dienste bleiben verborgen. Du siehst hier jeden Blick und kannst es jederzeit beenden." })}</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={() => void decide({ id: request.id, step: "allow", hours: 1 })} className="btn btn-flow disabled:opacity-50">{text({ en: "Allow for an hour", de: "Für eine Stunde erlauben" })}</button>
            <button type="button" disabled={busy} onClick={() => void decide({ id: request.id, step: "allow", hours: 24 })} className="btn btn-line disabled:opacity-50">{text({ en: "For a day", de: "Für einen Tag" })}</button>
            <button type="button" disabled={busy} onClick={() => void decide({ id: request.id, step: "decline" })} className="btn btn-line disabled:opacity-50">{text({ en: "No", de: "Nein" })}</button>
          </div>
        </div>
      ))}
      {view.open.map((entry) => (
        <p key={entry.id} className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-3 border-l-2 border-primary pl-4">
          <span>{text({ en: `Our support may look into this panel until ${when(entry.until)}.`, de: `Unser Support darf bis ${when(entry.until)} in dieses Panel sehen.` })}</span>
          <button type="button" disabled={busy} onClick={() => void decide({ id: entry.id, step: "end" })} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "End now", de: "Jetzt beenden" })}</button>
        </p>
      ))}
      {failed && <p role="alert" className="mb-4 text-amber-300">{failed}</p>}
      <details open={!quiet && view.looks.length > 0}>
        <summary className="w-fit cursor-pointer text-foreground/70 hover:text-primary">{text({ en: "Who of us may look into this panel", de: "Wer von uns in dieses Panel sehen darf" })}</summary>
        <p className="mt-3 max-w-[62ch] text-foreground/75">{view.never ? text({ en: "Nobody, and nobody asks either.", de: "Niemand, und es fragt auch niemand." }) : text({ en: "Nobody, unless you say yes here. Our support asks first, only when you have a ticket, and at most for as long as you allow.", de: "Niemand, außer du sagst hier Ja. Unser Support fragt vorher, nur wenn du ein Ticket hast, und höchstens so lange, wie du es erlaubst." })}</p>
        {view.looks.length > 0 && <ul className="mt-3 space-y-1">{view.looks.map((look, index) => <li key={index} className="text-foreground/75"><span className="font-semibold text-foreground">{look.name}</span> {text({ en: "looked in", de: "hat hineingesehen" })}, <time dateTime={look.at} title={when(look.at)}>{ago(look.at, locale)}</time></li>)}</ul>}
        <button type="button" disabled={busy} onClick={() => void decide({ step: view.never ? "ask_again" : "never" })} className="btn btn-sm btn-line mt-4 disabled:opacity-50">{view.never ? text({ en: "You may ask again", de: "Ihr dürft wieder fragen" }) : text({ en: "Never ask me", de: "Mich nie fragen" })}</button>
      </details>
    </section>
  )
}

/** On the first page of the panel, so that a request is not overlooked. */
export function AccessNote({ guildId, onOpen }: { guildId: string; onOpen: () => void }) {
  const text = useText()
  const { view } = useAccess(guildId)
  if (!view?.requests.length) return null
  return (
    <p className="mb-6 flex flex-wrap items-center gap-x-5 gap-y-3 border-l-2 border-primary pl-4">
      <span>{text({ en: `${view.requests[0].name} from our support asks to look into this panel.`, de: `${view.requests[0].name} vom Support bittet um einen Blick in dieses Panel.` })}</span>
      <button type="button" onClick={onOpen} className="btn btn-sm btn-line">{text({ en: "Decide", de: "Entscheiden" })}</button>
    </p>
  )
}
