"use client"

import { useState } from "react"
import type { Words } from "@/lib/i18n/translate"
import { MEMBERSHIP_TIERS } from "@/lib/memberships"
import type { Check, Part, UplytechState } from "@/lib/uplytech/state"
import { useLocale, useText } from "@/lib/ui-language"
import { Ago, AreaHeader, Heading, Line, SetupHint, State, useTeamAction, useTeamData } from "../parts"

const PATH = "/api/team/uplytech"

const VARIABLES: Record<string, Words> = {
  UPLYTECH_ENABLED: { en: "true switches the connection on", de: "true schaltet die Verbindung ein" },
  UPLYTECH_API_URL: { en: "Address of the UplyTech API, beginning with https", de: "Adresse der UplyTech API, beginnt mit https" },
  UPLYTECH_JWKS_URL: { en: "Address of the keys for the access of UplyTech, only in the .env on the server", de: "Adresse der Schlüssel für den Zugriff von UplyTech, nur in der .env auf dem Server" },
  UPLYTECH_API_KEY: { en: "Key of the UplyTech API, only for reading", de: "Schlüssel der UplyTech API, nur zum Lesen" },
}

const PART_WORDS: Record<Part, { name: Words; what: Words }> = {
  plans: { name: { en: "Licences", de: "Lizenzen" }, what: { en: "A plan from UplyTech counts on servers that have none here.", de: "Ein Plan von UplyTech gilt auf Servern, die hier keinen haben." } },
  webhook: { name: { en: "Changes at once", de: "Änderungen sofort" }, what: { en: "UplyTech tells us when a licence changes. Without it we ask every five minutes.", de: "UplyTech sagt Bescheid, wenn sich eine Lizenz ändert. Sonst fragen wir alle fünf Minuten." } },
  central: { name: { en: "Access for UplyTech", de: "Zugriff für UplyTech" }, what: { en: "UplyTech can give plans, change server settings, answer tickets and look at accounts, invoices and numbers. Each time stands in the log.", de: "UplyTech kann Pläne vergeben, Servereinstellungen ändern, Tickets beantworten und Konten, Rechnungen und Zahlen ansehen. Jedes Mal steht im Protokoll." } },
  accounts: { name: { en: "Connected accounts", de: "Verbundene Konten" }, what: { en: "People can connect their UplyTech account. Nobody has to.", de: "Leute können ihr UplyTech-Konto verbinden. Niemand muss." } },
  events: { name: { en: "Messages to UplyTech", de: "Meldungen an UplyTech" }, what: { en: "New server, changed plan, new ticket and outage, without names and texts.", de: "Neuer Server, geänderter Plan, neues Ticket und Störung, ohne Namen und Texte." } },
  company: { name: { en: "Company data", de: "Unternehmensdaten" }, what: { en: "Fill in what is still open in our legal notice.", de: "Ergänzen, was in unserem Impressum noch offen ist." } },
  sales: { name: { en: "Sale of plans", de: "Verkauf der Pläne" }, what: { en: "UplyTech decides, as long as PAYMENTS_ENABLED is empty.", de: "UplyTech entscheidet, solange PAYMENTS_ENABLED leer ist." } },
}

const TROUBLE: Record<string, Words> = {
  off: { en: "not set up", de: "nicht eingerichtet" },
  away: { en: "does not answer", de: "antwortet nicht" },
  paused: { en: "did not answer several times, the next try comes in half a minute", de: "hat mehrmals nicht geantwortet, der nächste Versuch kommt in einer halben Minute" },
  refused: { en: "refuses the key", de: "lehnt den Schlüssel ab" },
  not_found: { en: "does not offer this yet", de: "bietet das noch nicht an" },
  too_many: { en: "was asked too often", de: "wurde zu oft gefragt" },
  not_accepted: { en: "gave an answer we do not understand", de: "hat etwas geantwortet, das wir nicht verstehen" },
}
const CHECKS: Record<Check["what"], Words> = {
  api: { en: "UplyTech API", de: "UplyTech API" },
  plans: { en: "Licences", de: "Lizenzen" },
  keys: { en: "Keys for the access of UplyTech", de: "Schlüssel für den Zugriff von UplyTech" },
  company: { en: "Company data and sale", de: "Unternehmensdaten und Verkauf" },
}
const FACTS: Record<UplytechState["company"]["differs"][number], Words> = {
  name: { en: "name", de: "Name" },
  street: { en: "street", de: "Straße" },
  city: { en: "city", de: "Ort" },
  email: { en: "email address", de: "E-Mail-Adresse" },
}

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

const tierName = (tier: string) => (Object.hasOwn(MEMBERSHIP_TIERS, tier) ? MEMBERSHIP_TIERS[tier as keyof typeof MEMBERSHIP_TIERS].name : tier)
