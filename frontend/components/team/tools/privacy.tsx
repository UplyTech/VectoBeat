"use client"

import { Empty } from "@/components/panel/ui"
import { useText } from "@/lib/ui-language"
import { Ago, AreaHeader, Line, State, useTeamData } from "../parts"

type Export = { id: string; discordId: string; status: string; createdAt: string }

export function PrivacyTool() {
  const text = useText()
  const { data, failed, reload } = useTeamData<Export[]>("/api/admin/compliance/export-requests")
  return (
    <>
      <AreaHeader area="privacy" />
      <p className="mb-5 max-w-[64ch] text-foreground/70">{text({ en: "Everybody can download their own data in the account. We note who did it and when, and delete the note after 30 days.", de: "Jeder kann seine Daten selbst im Konto herunterladen. Wir merken uns, wer das wann getan hat, und löschen den Eintrag nach 30 Tagen." })}</p>
      <State data={data} failed={failed} onRetry={reload}>
        {data?.length === 0 && <Empty title={text({ en: "Nobody in the last 30 days", de: "In den letzten 30 Tagen niemand" })} />}
        <ul>
          {data?.map((entry) => (
            <Line key={entry.id} title={<Ago at={entry.createdAt} />}>
              {text({ en: "Account ", de: "Konto " })}{entry.discordId}
              {entry.status !== "completed" && <span className="text-amber-300">, {text({ en: "did not work", de: "hat nicht geklappt" })}</span>}
            </Line>
          ))}
        </ul>
      </State>
    </>
  )
}
