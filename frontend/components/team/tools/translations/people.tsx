"use client"

/** Who may translate. */
import { useState } from "react"
import { Empty } from "@/components/panel/ui"
import type { Translator } from "@/lib/community/translators"
import { useText } from "@/lib/ui-language"
import { Ago, Heading, State, SureButton, useTeamAction, useTeamData } from "@/components/team/parts"

type Person = Translator & { accepted: number }

const GROUPS = [
  { state: "waiting", title: { en: "Want to join", de: "Möchten mitmachen" } },
  { state: "in", title: { en: "Translate with us", de: "Übersetzen mit" } },
  { state: "out", title: { en: "Declined or finished", de: "Abgelehnt oder fertig" } },
] as const

export function People({ mayChange }: { mayChange: boolean }) {
  const text = useText()
  const { data, failed, reload } = useTeamData<{ translators: Person[] }>("/api/team/translations/translators")
  return (
    <State data={data} failed={failed} onRetry={reload}>
      {data?.translators.length === 0 && <Empty title={text({ en: "Nobody has signed up yet", de: "Noch hat sich niemand angemeldet" })} />}
      {GROUPS.map(({ state, title }) => {
        const people = data?.translators.filter((person) => person.state === state) ?? []
        if (!people.length) return null
        return (
          <section key={state}>
            <Heading>{text(title)}</Heading>
            <ul>{people.map((person) => <PersonLine key={`${person.discordId} ${person.language}`} person={person} mayChange={mayChange} onDone={reload} />)}</ul>
          </section>
        )
      })}
    </State>
  )
}

function PersonLine({ person, mayChange, onDone }: { person: Person; mayChange: boolean; onDone: () => Promise<void> }) {
  const text = useText()
  const { run, busy } = useTeamAction()
  const [message, setMessage] = useState("")
  const decide = async (state: "in" | "out") => {
    const done = state === "in" ? text({ en: `${person.name} translates with us now`, de: `${person.name} übersetzt jetzt mit uns` }) : text({ en: "Done, the person hears from us", de: "Erledigt, die Person hört von uns" })
    if (await run("/api/team/translations/translators", "POST", { id: person.discordId, language: person.language, state, message }, done)) await onDone()
  }
  return (
    <li className="border-t border-border/70 py-5">
      <p className="break-words text-lg font-semibold">{text({ en: `${person.name}, ${person.languageName}`, de: `${person.name}, ${person.languageName}` })}</p>
      <p className="text-foreground/65"><Ago at={person.createdAt} />{person.accepted > 0 && `, ${person.accepted === 1 ? text({ en: "1 text accepted", de: "1 Text angenommen" }) : text({ en: `${person.accepted} texts accepted`, de: `${person.accepted} Texte angenommen` })}`}</p>
      {person.wish && <p className="mt-2 max-w-[76ch] whitespace-pre-wrap break-words">{person.wish}</p>}
      {person.message && <p className="mt-2 max-w-[76ch] whitespace-pre-wrap break-words border-l-2 border-border pl-4 text-foreground/70">{person.message}</p>}
      {mayChange && (
        <div className="mt-3 grid max-w-3xl gap-3">
          <textarea rows={2} maxLength={1000} value={message} onChange={(event) => setMessage(event.target.value)} aria-label={text({ en: "Message to the person", de: "Nachricht an die Person" })} placeholder={person.state === "waiting" ? text({ en: "Message to the person. Needed if you decline.", de: "Nachricht an die Person. Nötig, wenn du ablehnst." }) : text({ en: "Message to the person", de: "Nachricht an die Person" })} className="field resize-y" />
          <div className="flex flex-wrap items-center gap-3">
            {person.state !== "in" && <button type="button" disabled={busy} onClick={() => void decide("in")} className="btn btn-sm btn-flow disabled:opacity-50">{text({ en: "Take in", de: "Aufnehmen" })}</button>}
            {person.state === "waiting" && <button type="button" disabled={busy || message.trim().length < 5} onClick={() => void decide("out")} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Decline", de: "Ablehnen" })}</button>}
            {person.state === "in" && <SureButton disabled={busy || message.trim().length < 5} question={text({ en: "End it? Accepted texts stay.", de: "Beenden? Angenommene Texte bleiben." })} yes={text({ en: "End", de: "Beenden" })} onYes={() => decide("out")}>{text({ en: "End the work", de: "Mitarbeit beenden" })}</SureButton>}
          </div>
        </div>
      )}
    </li>
  )
}
