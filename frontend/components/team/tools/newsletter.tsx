"use client"

import { useState, type FormEvent } from "react"
import type { Words } from "@/lib/i18n/translate"
import type { MailTopic } from "@/lib/mail-consent"
import { useLocale, useText } from "@/lib/ui-language"
import { Ago, AreaHeader, Heading, Labelled, Line, State, useTeamAction, useTeamData } from "../parts"

type Data = { campaigns: Array<{ id: string; subject: string; sentAt: string | null; createdAt?: string; recipientCount: number }>; subscribers: Array<{ email: string; name: string | null }> }
const TOPICS: Array<[MailTopic, Words]> = [
  ["releaseNotes", { en: "New features", de: "Neue Funktionen" }],
  ["communityEvents", { en: "Events", de: "Veranstaltungen" }],
  ["betaProgram", { en: "Trying things early", de: "Früh ausprobieren" }],
  ["maintenanceAlerts", { en: "Planned maintenance", de: "Geplante Wartung" }],
  ["downtimeAlerts", { en: "Outages", de: "Ausfälle" }],
  ["securityNotifications", { en: "Safety", de: "Sicherheit" }],
]

export function NewsletterTool() {
  const text = useText()
  const locale = useLocale()
  const { data, failed, reload } = useTeamData<Data>("/api/newsletter/campaigns", { includeSubscribers: "true" })
  const { run, busy } = useTeamAction()
  const [sure, setSure] = useState(false)
  const [result, setResult] = useState<{ targeted: number; delivered: number } | null>(null)
  const readers = data?.subscribers.length ?? 0
  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!sure) return setSure(true)
    const form = event.currentTarget
    const fields = Object.fromEntries(new FormData(form))
    setSure(false)
    const answer = await run<{ stats: { targeted: number; delivered: number } }>("/api/newsletter/campaigns", "POST", fields)
    if (!answer) return
    setResult(answer.stats)
    form.reset()
    await reload()
  }
  return (
    <>
      <AreaHeader area="newsletter" />
      <State data={data} failed={failed} onRetry={reload}>
        <p className="text-lg">{readers === 1 ? text({ en: "1 person reads along.", de: "1 Person liest mit." }) : text({ en: `${readers.toLocaleString(locale)} people read along.`, de: `${readers.toLocaleString(locale)} Leute lesen mit.` })}</p>
        <form onSubmit={(event) => void send(event)} onChange={() => setSure(false)} className="mt-7 grid max-w-2xl gap-5">
          <Labelled label={text({ en: "What is it about?", de: "Worum geht es?" })} hint={text({ en: "Whoever has switched this off in the account gets nothing.", de: "Wer das im Konto ausgeschaltet hat, bekommt nichts." })}>
            <select name="topic" className="field">{TOPICS.map(([key, words]) => <option key={key} value={key}>{text(words)}</option>)}</select>
          </Labelled>
          <Labelled label={text({ en: "Subject", de: "Betreff" })}><input name="subject" required maxLength={200} className="field" /></Labelled>
          <Labelled label={text({ en: "Text", de: "Text" })} hint={text({ en: "## makes a heading, **bold**, [word](https://…) a link. The link to unsubscribe is added.", de: "## macht eine Überschrift, **fett**, [Wort](https://…) einen Link. Der Link zum Abmelden kommt von selbst dazu." })}><textarea name="body" required rows={10} maxLength={10_000} className="field" /></Labelled>
          {sure && <p role="status" className="text-amber-300">{text({ en: `It goes to ${readers.toLocaleString(locale)} people and cannot be called back.`, de: `Das geht an ${readers.toLocaleString(locale)} Leute und lässt sich nicht zurückholen.` })}</p>}
          {result && <p role="status">{text({ en: `Sent to ${result.delivered} of ${result.targeted}. The others have switched the topic off or could not be reached.`, de: `An ${result.delivered} von ${result.targeted} verschickt. Die anderen haben das Thema ausgeschaltet oder waren nicht erreichbar.` })}</p>}
          <button type="submit" disabled={busy || readers === 0} className="btn btn-flow justify-self-start disabled:opacity-50">{busy ? text({ en: "Sending …", de: "Wird verschickt …" }) : sure ? text({ en: "Yes, send now", de: "Ja, jetzt senden" }) : text({ en: "Send", de: "Senden" })}</button>
        </form>
        <Heading>{text({ en: "Sent so far", de: "Bisher verschickt" })}</Heading>
        {data?.campaigns.length === 0 && <p className="text-foreground/65">{text({ en: "Nothing yet.", de: "Noch nichts." })}</p>}
        <ul>
          {data?.campaigns.map((campaign) => {
            const at = campaign.sentAt ?? campaign.createdAt
            return <Line key={campaign.id} title={campaign.subject}>{at && <Ago at={at} />}, {text({ en: `to ${campaign.recipientCount}`, de: `an ${campaign.recipientCount}` })}</Line>
          })}
        </ul>
      </State>
    </>
  )
}
