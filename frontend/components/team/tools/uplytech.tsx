"use client"

import { useState } from "react"
import type { Check, Part, UplytechState } from "@/lib/uplytech/state"
import { useLocale, useText } from "@/lib/ui-language"
import { Ago, AreaHeader, Heading, Line, SetupHint, State, useTeamAction, useTeamData } from "../parts"
import { PATH, TROUBLE, VARIABLES, CHECKS, PART_WORDS, FACTS, tierName } from "./uplytech/words"

export function UplytechTool() {
  const text = useText()
  const locale = useLocale()
  const { data, setData, failed, reload } = useTeamData<UplytechState>(PATH)
  const { run, busy } = useTeamAction()
  const [checks, setChecks] = useState<Check[] | null>(null)
  const check = async () => {
    const answer = await run<{ checks: Check[]; state: UplytechState }>(PATH, "POST", {})
    if (!answer) return
    setChecks(answer.checks)
    setData(answer.state)
  }
  const day = (at: string) => new Date(at).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })
  const trouble = (code: string) => text(TROUBLE[code] ?? TROUBLE.away)
  const isBroken = (state: UplytechState) => Boolean(state.last.trouble && (!state.last.ok || state.last.trouble.at > state.last.ok.at))

  return (
    <>
      <AreaHeader area="uplytech" actions={data?.on && <button type="button" disabled={busy} onClick={() => void check()} className="btn btn-line disabled:opacity-50">{busy ? text({ en: "Checking …", de: "Wird geprüft …" }) : text({ en: "Check now", de: "Jetzt prüfen" })}</button>} />
      <State data={data} failed={failed} onRetry={reload}>
        {data && (
          <>
            <p className="mb-7 max-w-[64ch] text-foreground/75">{text({ en: "VectoBeat works by itself, also without UplyTech. If the two disagree, VectoBeat is right.", de: "VectoBeat läuft für sich, auch ohne UplyTech. Sind sich beide nicht einig, gilt VectoBeat." })}</p>
            {data.wrong.length > 0 && (
              <p role="alert" className="mb-6 text-amber-300">
                {text({ en: "These values cannot be used: ", de: "Diese Werte lassen sich nicht verwenden: " })}
                <code className="break-all font-mono text-base">{data.wrong.join(", ")}</code>
              </p>
            )}
            <SetupHint names={data.missing.map((name) => ({ name, what: VARIABLES[name] }))}>
              {data.on ? text({ en: "The connection is on, but without a key we can neither read licences nor send messages.", de: "Die Verbindung ist an, aber ohne Schlüssel können wir weder Lizenzen lesen noch Meldungen schicken." }) : text({ en: "The connection is off. Nothing is asked and nothing is sent.", de: "Die Verbindung ist aus. Es wird nichts gefragt und nichts geschickt." })}
            </SetupHint>

            {data.on && (
              <>
                <Heading>{text({ en: "Connection", de: "Verbindung" })}</Heading>
                <ul>
                  <Line
                    title={data.host}
                    side={
                      <span className={data.paused || isBroken(data) ? "text-amber-300" : data.last.ok ? "text-emerald-400" : "text-foreground/60"}>
                        {data.paused ? text({ en: "Does not answer", de: "Antwortet nicht" }) : isBroken(data) ? text({ en: "Trouble", de: "Gestört" }) : data.last.ok ? text({ en: "Works", de: "Klappt" }) : text({ en: "Not asked yet", de: "Noch nicht gefragt" })}
                      </span>
                    }
                  >
                    {data.last.ok && <p>{text({ en: "Last answer ", de: "Letzte Antwort " })}<Ago at={data.last.ok.at} /></p>}
                    {isBroken(data) && data.last.trouble && <p className="text-amber-300">{text({ en: "UplyTech ", de: "UplyTech " })}{trouble(data.last.trouble.detail)}, <Ago at={data.last.trouble.at} /></p>}
                    {data.last.webhook && <p>{text({ en: "UplyTech last reported a change ", de: "UplyTech hat zuletzt eine Änderung gemeldet " })}<Ago at={data.last.webhook.at} /></p>}
                    {data.last.central && <p>{text({ en: "UplyTech was last in here ", de: "UplyTech hat zuletzt hier zugegriffen " })}<Ago at={data.last.central.at} /></p>}
                    {data.last.event && <p>{text({ en: "Last message sent ", de: "Letzte Meldung verschickt " })}<Ago at={data.last.event.at} /></p>}
                    {data.waiting > 0 && <p>{data.waiting === 1 ? text({ en: "1 message is waiting to be sent", de: "1 Meldung wartet auf den Versand" }) : text({ en: `${data.waiting} messages are waiting to be sent`, de: `${data.waiting} Meldungen warten auf den Versand` })}</p>}
                  </Line>
                </ul>
                {checks && (
                  <ul role="status" className="mt-4 space-y-1">
                    {checks.map(({ what, result }) => <li key={what}>{text(CHECKS[what])}: {result === "ok" ? <span className="text-emerald-400">{text({ en: "works", de: "klappt" })}</span> : <span className="text-amber-300">{trouble(result)}</span>}</li>)}
                  </ul>
                )}

                <Heading>{text({ en: "What runs over UplyTech", de: "Was über UplyTech läuft" })}</Heading>
                <ul>
                  {(Object.keys(PART_WORDS) as Part[]).map((part) => (
                    <Line key={part} title={text(PART_WORDS[part].name)} side={<span className={data.parts[part] ? "text-emerald-400" : "text-foreground/50"}>{data.parts[part] ? text({ en: "On", de: "An" }) : text({ en: "Off", de: "Aus" })}</span>}>
                      {text(PART_WORDS[part].what)}
                      {part === "sales" && data.parts.sales && (
                        <p>
                          {data.ownSales !== null
                            ? text({ en: "PAYMENTS_ENABLED is set here, so that counts.", de: "PAYMENTS_ENABLED ist hier gesetzt, deshalb gilt das." })
                            : data.company.sales
                              ? data.company.sales.allowed ? text({ en: "UplyTech allows it.", de: "UplyTech gibt ihn frei." }) : text({ en: "UplyTech does not allow it yet.", de: "UplyTech gibt ihn noch nicht frei." })
                              : text({ en: "No answer from UplyTech yet, so nothing is sold.", de: "Noch keine Antwort von UplyTech, deshalb wird nichts verkauft." })}
                        </p>
                      )}
                      {part === "company" && data.company.differs.length > 0 && <p className="text-amber-300">{text({ en: "UplyTech has something else for: ", de: "Bei UplyTech steht etwas anderes bei: " })}{data.company.differs.map((fact) => text(FACTS[fact])).join(", ")}. {text({ en: "Ours counts.", de: "Es gilt unseres." })}</p>}
                    </Line>
                  ))}
                </ul>
                {data.last.planName && <p className="mt-4 text-amber-300">{text({ en: "UplyTech named a plan that we do not know: ", de: "UplyTech hat einen Plan genannt, den wir nicht kennen: " })}<code className="break-all font-mono text-base">{data.last.planName.detail}</code>. {text({ en: "It counts as Free. UPLYTECH_TIER_MAP can translate it.", de: "Er zählt als Free. Mit UPLYTECH_TIER_MAP lässt er sich übersetzen." })}</p>}
              </>
            )}

            {data.grants.length > 0 && (
              <>
                <Heading>{text({ en: "Plans given by UplyTech", de: "Von UplyTech vergebene Pläne" })}</Heading>
                <ul>{data.grants.map((entry) => <Line key={entry.guildId} title={entry.name ?? entry.guildId} side={entry.until ? text({ en: `until ${day(entry.until)}`, de: `bis ${day(entry.until)}` }) : text({ en: "no end", de: "ohne Ende" })}>{tierName(entry.tier)}</Line>)}</ul>
              </>
            )}
            {data.licenses.length > 0 && (
              <>
                <Heading>{text({ en: "Licences at UplyTech", de: "Lizenzen bei UplyTech" })}</Heading>
                <ul>
                  {data.licenses.map((entry) => (
                    <Line key={entry.guildId} title={<>{text({ en: "Server ", de: "Server " })}{entry.guildId}</>} side={entry.used ? <span className="text-emerald-400">{text({ en: "Counts", de: "Gilt" })}</span> : <span className="text-foreground/60">{text({ en: "Does not count, the server has a plan here", de: "Gilt nicht, der Server hat hier einen Plan" })}</span>}>
                      {tierName(entry.tier)}
                      {entry.until && <>, {text({ en: `until ${day(entry.until)}`, de: `bis ${day(entry.until)}` })}</>}, {text({ en: "asked ", de: "gefragt " })}<Ago at={entry.at} />
                    </Line>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </State>
    </>
  )
}
