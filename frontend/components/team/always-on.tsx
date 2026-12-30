"use client"

import { Empty, ViewHeader } from "@/components/panel/ui"
import type { AlwaysOnList } from "@/lib/support/always-on"
import { useText } from "@/lib/ui-language"
import { Ago, Heading, Line, State, SureButton, useTeamAction, useTeamData } from "./parts"

/** Free servers that want the bot around the clock until plans are sold. */
export function AlwaysOnPage() {
  const text = useText()
  const { data, failed, reload } = useTeamData<AlwaysOnList>("/api/team/always-on")
  const { run, busy } = useTeamAction()
  const decide = async (guildId: string, step: "grant" | "decline", done: string) => {
    if (await run("/api/team/always-on", "PATCH", { guildId, step }, done)) await reload()
  }
  const waiting = data?.requests.filter((entry) => !entry.granted) ?? []
  const granted = data?.requests.filter((entry) => entry.granted) ?? []
  return (
    <>
      <ViewHeader title={text({ en: "Around the clock", de: "Rund um die Uhr" })} intro={text({ en: "The bot stays in the channel of a free server, also when nobody is there. This ends by itself on the day plans are sold.", de: "Der Bot bleibt im Kanal eines kostenlosen Servers, auch wenn niemand da ist. Das endet von selbst an dem Tag, an dem es Pläne zu kaufen gibt." })} />
      <State data={data} failed={failed} onRetry={reload}>
        {data?.ended && <p className="mb-5 text-amber-300">{text({ en: "Plans are on sale, so none of these counts any more.", de: "Pläne sind im Verkauf, deshalb gilt hiervon nichts mehr." })}</p>}
        {waiting.length === 0 && <Empty title={text({ en: "Nobody is waiting", de: "Niemand wartet" })}>{text({ en: "Requests come from the panel of the server, under Sound and queue.", de: "Anfragen kommen aus dem Panel des Servers, unter Klang und Warteschlange." })}</Empty>}
        <ul>
          {waiting.map((entry) => (
            <Line
              key={entry.guildId}
              title={entry.server}
              side={
                <>
                  <button type="button" disabled={busy} onClick={() => void decide(entry.guildId, "grant", text({ en: "Switched on", de: "Freigegeben" }))} className="btn btn-sm btn-flow disabled:opacity-50">{text({ en: "Allow", de: "Freigeben" })}</button>
                  <button type="button" disabled={busy} onClick={() => void decide(entry.guildId, "decline", text({ en: "Declined", de: "Abgelehnt" }))} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Decline", de: "Ablehnen" })}</button>
                </>
              }
            >
              {entry.reason && <p className="max-w-[70ch] whitespace-pre-wrap text-foreground/85">{entry.reason}</p>}
              <Ago at={entry.at} />
            </Line>
          ))}
        </ul>
        {granted.length > 0 && (
          <>
            <Heading>{text({ en: "Allowed", de: "Freigegeben" })}</Heading>
            <ul>
              {granted.map((entry) => (
                <Line key={entry.guildId} title={entry.server} side={<SureButton disabled={busy} question={text({ en: "End it?", de: "Beenden?" })} yes={text({ en: "Yes, end it", de: "Ja, beenden" })} onYes={() => decide(entry.guildId, "decline", text({ en: "Ended", de: "Beendet" }))}>{text({ en: "End", de: "Beenden" })}</SureButton>}>
                  <Ago at={entry.at} />
                </Line>
              ))}
            </ul>
          </>
        )}
      </State>
    </>
  )
}
