"use client"

import Link from "next/link"
import { Empty } from "@/components/panel/ui"
import type { Tester, TesterState } from "@/lib/community/testers"
import type { Words } from "@/lib/i18n/translate"
import { useText } from "@/lib/ui-language"
import { Ago, AreaHeader, Heading, Line, State, SureButton, useTeamAction, useTeamData } from "../parts"

const GROUPS: Array<{ state: TesterState; title: Words }> = [
  { state: "waiting", title: { en: "Want to join", de: "Möchten mitmachen" } },
  { state: "in", title: { en: "Test with us", de: "Testen mit" } },
  { state: "out", title: { en: "Declined or finished", de: "Abgelehnt oder fertig" } },
]

export function TestersTool() {
  const text = useText()
  const { data, failed, reload } = useTeamData<{ testers: Tester[] }>("/api/team/testers")
  const { run, busy } = useTeamAction()
  const decide = async (id: string, state: "in" | "out", done: string) => {
    if (await run("/api/team/testers", "POST", { id, state }, done)) await reload()
  }
  return (
    <>
      <AreaHeader area="testers" actions={<Link href="/test" className="btn btn-line">{text({ en: "Open the page", de: "Seite ansehen" })}</Link>} />
      <State data={data} failed={failed} onRetry={reload}>
        {data?.testers.length === 0 && <Empty title={text({ en: "Nobody has signed up yet", de: "Noch hat sich niemand angemeldet" })} />}
        {GROUPS.map(({ state, title }) => {
          const people = data?.testers.filter((tester) => tester.state === state) ?? []
          if (!people.length) return null
          return (
            <section key={state}>
              <Heading>{text(title)}</Heading>
              <ul>
                {people.map((tester) => (
                  <Line
                    key={tester.discordId}
                    title={text({ en: `${tester.name} with ${tester.guildName}`, de: `${tester.name} mit ${tester.guildName}` })}
                    side={
                      <>
                        {state !== "in" && <button type="button" disabled={busy} onClick={() => void decide(tester.discordId, "in", text({ en: `${tester.name} is in, and the server has Pro`, de: `${tester.name} ist dabei, und der Server hat Pro` }))} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Take in", de: "Aufnehmen" })}</button>}
                        {state === "waiting" && <button type="button" disabled={busy} onClick={() => void decide(tester.discordId, "out", text({ en: "Declined", de: "Abgelehnt" }))} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Decline", de: "Ablehnen" })}</button>}
                        {state === "in" && <SureButton disabled={busy} question={text({ en: "End it? The server loses Pro at once.", de: "Beenden? Der Server verliert Pro sofort." })} yes={text({ en: "End", de: "Beenden" })} onYes={() => decide(tester.discordId, "out", text({ en: "The test is over for them", de: "Der Test ist für sie vorbei" }))}>{text({ en: "End the test", de: "Test beenden" })}</SureButton>}
                      </>
                    }
                  >
                    <Ago at={tester.decidedAt ?? tester.createdAt} />
                    {tester.showName && text({ en: ", wants to be named", de: ", möchte genannt werden" })}
                    {tester.wish && <p className="mt-1 max-w-[72ch] whitespace-pre-wrap break-words text-foreground">{tester.wish}</p>}
                  </Line>
                ))}
              </ul>
            </section>
          )
        })}
      </State>
    </>
  )
}
