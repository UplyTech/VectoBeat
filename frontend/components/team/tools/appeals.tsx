"use client"

import { Empty } from "@/components/panel/ui"
import { useText } from "@/lib/ui-language"
import { Ago, AreaHeader, Heading, Line, State, SureButton, useTeamAction, useTeamData } from "../parts"

type Infraction = { id: string; discordId: string; type: string; reason: string; createdAt: string }
type Appeal = { id: string; discordId: string; infractionId: string; status: string; message: string | null; createdAt: string }

export function AppealsTool() {
  const text = useText()
  const bans = useTeamData<{ infractions: Infraction[] }>("/api/admin/infractions")
  const appeals = useTeamData<{ appeals: Appeal[] }>("/api/admin/appeals")
  const { run, busy } = useTeamAction()
  const again = () => Promise.all([bans.reload(), appeals.reload()])
  const decide = async (id: string, status: "accepted" | "rejected") => {
    const done = status === "accepted" ? text({ en: "The ban is lifted", de: "Die Sperre ist aufgehoben" }) : text({ en: "The ban stays", de: "Die Sperre bleibt" })
    if (await run(`/api/admin/appeals/${id}`, "PATCH", { status }, done)) await again()
  }
  const lift = async (id: string) => {
    if (await run(`/api/admin/infractions/${id}`, "DELETE", {}, text({ en: "The ban is lifted", de: "Die Sperre ist aufgehoben" }))) await again()
  }
  const types: Record<string, { en: string; de: string }> = { ban: { en: "Banned", de: "Gesperrt" }, warn: { en: "Warned", de: "Verwarnt" }, kick: { en: "Removed", de: "Entfernt" } }
  const open = appeals.data?.appeals.filter((appeal) => appeal.status === "pending") ?? []
  return (
    <>
      <AreaHeader area="appeals" />
      <State data={appeals.data} failed={appeals.failed} onRetry={again}>
        <Heading>{text({ en: "People who object", de: "Wer sich wehrt" })}</Heading>
        {open.length === 0 && <p className="text-foreground/65">{text({ en: "Nobody at the moment.", de: "Gerade niemand." })}</p>}
        <ul>
          {open.map((appeal) => (
            <Line
              key={appeal.id}
              title={<>{text({ en: "Account ", de: "Konto " })}{appeal.discordId}</>}
              side={
                <>
                  <button type="button" disabled={busy} onClick={() => void decide(appeal.id, "accepted")} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Lift the ban", de: "Sperre aufheben" })}</button>
                  <button type="button" disabled={busy} onClick={() => void decide(appeal.id, "rejected")} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Ban stays", de: "Sperre bleibt" })}</button>
                </>
              }
            >
              <Ago at={appeal.createdAt} />
              {appeal.message && <p className="mt-1 max-w-[72ch] whitespace-pre-wrap text-foreground">{appeal.message}</p>}
            </Line>
          ))}
        </ul>
      </State>
      <Heading>{text({ en: "Bans and warnings", de: "Sperren und Verwarnungen" })}</Heading>
      <State data={bans.data} failed={bans.failed} onRetry={again}>
        {bans.data?.infractions.length === 0 && <Empty title={text({ en: "Nobody is banned", de: "Niemand ist gesperrt" })} />}
        <ul>
          {bans.data?.infractions.map((entry) => (
            <Line key={entry.id} title={<>{text(types[entry.type] ?? { en: entry.type, de: entry.type })}: {entry.discordId}</>} side={<SureButton disabled={busy} question={text({ en: "Take it back?", de: "Zurücknehmen?" })} yes={text({ en: "Yes", de: "Ja" })} onYes={() => lift(entry.id)}>{text({ en: "Take back", de: "Zurücknehmen" })}</SureButton>}>
              {entry.reason}, <Ago at={entry.createdAt} />
            </Line>
          ))}
        </ul>
      </State>
    </>
  )
}
