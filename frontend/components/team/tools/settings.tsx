"use client"

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { useUndo } from "@/components/panel/undo"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import type { Words } from "@/lib/i18n/translate"
import { AREA_WORDS, settingOf, SETTING_AREAS, SETTINGS, type SettingArea } from "@/lib/settings/catalog"
import type { Probe, ProbeName, Result } from "@/lib/settings/probes"
import type { SettingsAnswer } from "@/lib/settings/service"
import { useLocale, useText } from "@/lib/ui-language"
import { AreaHeader, Choices, Heading, Labelled, SearchField, State, SureButton, useProblem, useTeamAction } from "../parts"
import { ChangeWords, SettingEntry } from "./settings-entry"
import { SettingsBackup, SettingsFixed, SettingsHistory } from "./settings-more"

const PATH = "/api/team/settings"
type Page = Extract<SettingsAnswer, { version: number }>
type Gate = "two_factor_setup" | "two_factor_code"
type View = "values" | "history" | "backup" | "fixed"
const isGate = (code: string): code is Gate => code === "two_factor_setup" || code === "two_factor_code"

const PROBE_WORDS: Record<ProbeName, Words> = {
  smtp: { en: "Test mail to your own address", de: "Testmail an deine eigene Adresse" },
  imap: { en: "Support mailbox", de: "Support-Postfach" },
  stripe: { en: "Stripe", de: "Stripe" },
  stripe_price: { en: "Price at Stripe", de: "Preis bei Stripe" },
  bot_token: { en: "Token of the bot", de: "Token des Bots" },
  extra_bots: { en: "Further bot", de: "Weiterer Bot" },
  guild: { en: "Our Discord server", de: "Unser Discord-Server" },
  channel: { en: "Channel", de: "Kanal" },
  lavalink: { en: "Music server", de: "Musikserver" },
  alert_channel: { en: "Message to the Discord channel", de: "Nachricht in den Discord-Kanal" },
  alert_mail: { en: "Alarm by mail", de: "Alarm per Mail" },
  signin_webhook: { en: "Report about sign-ins", de: "Meldung über Anmeldungen" },
  twitch: { en: "Twitch", de: "Twitch" },
  lastfm: { en: "Last.fm", de: "Last.fm" },
  sentry: { en: "Project in Sentry", de: "Projekt in Sentry" },
  github_team: { en: "GitHub token of the team", de: "GitHub-Token des Teams" },
  github_changelog: { en: "GitHub for the changelog", de: "GitHub für die Neuigkeiten" },
  uplytech: { en: "UplyTech API", de: "UplyTech API" },
  uplytech_plans: { en: "Licences at UplyTech", de: "Lizenzen bei UplyTech" },
}
const RESULT_WORDS: Record<Result, Words> = {
  ok: { en: "works", de: "klappt" },
  missing: { en: "not entered", de: "nicht eingetragen" },
  refused: { en: "refuses the access", de: "lehnt den Zugang ab" },
  away: { en: "does not answer", de: "antwortet nicht" },
  not_found: { en: "not found", de: "nicht gefunden" },
  wrong: { en: "does not accept the value", de: "nimmt den Wert nicht an" },
  no_address: { en: "your account has no mail address", de: "in deinem Konto steht keine Mailadresse" },
}

export function SettingsTool() {
  const text = useText()
  const locale = useLocale()
  const ask = usePanelRequest()
  const problem = useProblem()
  const { say, complain } = useUndo()
  const [data, setData] = useState<SettingsAnswer | null>(null)
  const [gate, setGate] = useState<Gate | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<View>("values")
  const [area, setArea] = useState<SettingArea>("mail")
  const [q, setQ] = useState("")
  const [reviewing, setReviewing] = useState(false)
  const [results, setResults] = useState<{ area: SettingArea; list: Probe[] } | null>(null)
  const review = useRef<HTMLElement>(null)

  /** One request. A code that is missing or has run out leads back to the question for it. */
  const send = useCallback(async <R,>(path: string, method: "GET" | "POST" | "PATCH" | "DELETE", fields: Record<string, unknown> = {}): Promise<R | null> => {
    setBusy(true)
    try {
      return await ask<R>(path, { method, data: fields })
    } catch (error) {
      const code = error instanceof Error ? error.message : ""
      if (isGate(code)) {
        setGate(code)
        setData(null)
      } else if (method === "GET") setFailed(problem(error))
      else complain(problem(error))
      return null
    } finally {
      setBusy(false)
    }
  }, [ask, complain, problem])
  const act = useCallback(<R,>(action: string, fields: Record<string, unknown>) => send<R>(`${PATH}/${action}`, "POST", fields), [send])
  const load = useCallback(async () => {
    setFailed(null)
    const answer = await send<SettingsAnswer>(PATH, "GET")
    if (!answer) return
    setGate(null)
    setData(answer)
  }, [send])
  useEffect(() => void load(), [load])

  const page = data && "version" in data ? (data as Page) : null
  const until = page?.until
  // The values leave the screen together with the ten minutes.
  useEffect(() => {
    if (!until) return
    const timer = window.setTimeout(() => {
      setGate("two_factor_code")
      setData(null)
    }, Math.max(0, new Date(until).getTime() - Date.now()))
    return () => window.clearTimeout(timer)
  }, [until])
  useEffect(() => {
    if (reviewing) review.current?.focus()
  }, [reviewing])

  if (gate) return <><AreaHeader area="settings" /><Door gate={gate} busy={busy} onCode={async (code) => { if (await act("confirm", { code })) await load() }} /></>

  const change = async (key: string, value: string | null) => {
    const answer = await send<SettingsAnswer>(PATH, "PATCH", { changes: [{ key, value }] })
    if (answer) setData(answer)
    return Boolean(answer)
  }
  const drop = async (key?: string) => {
    const answer = await send<SettingsAnswer>(PATH, "DELETE", key ? { key } : {})
    if (!answer) return
    setData(answer)
    setReviewing(false)
  }
  const apply = async () => {
    const answer = await act<{ count: number }>("apply", { stamp: page?.stamp })
    if (!answer) return void load()
    setReviewing(false)
    setResults(null)
    say(answer.count === 1 ? text({ en: "1 change counts now", de: "1 Änderung gilt jetzt" }) : text({ en: `${answer.count} changes count now`, de: `${answer.count} Änderungen gelten jetzt` }))
    await load()
  }
  const undo = async (version: number) => {
    if (!(await act("undo", { version }))) return
    await load()
    setReviewing(true)
  }
  const test = async () => {
    setResults(null)
    const answer = await act<{ results: Probe[] }>("test", { area })
    if (answer) setResults({ area, list: answer.results })
  }

  const values = new Map(page?.values.map((state) => [state.key, state]))
  const drafts = page?.values.filter((state) => state.draft) ?? []
  const wanted = q.trim().toLowerCase()
  const found = SETTINGS.filter((entry) => (wanted ? [entry.key, text(entry.name), text(entry.help)].some((words) => words.toLowerCase().includes(wanted)) : entry.area === area))
  const nameOf = (key: string) => text(settingOf(key)?.name ?? { en: key, de: key })

  return (
    <>
      <AreaHeader area="settings" actions={page && <button type="button" disabled={busy} onClick={async () => { if (await act("leave", {})) { setData(null); setGate("two_factor_code") } }} className="btn btn-line disabled:opacity-50">{text({ en: "Lock again", de: "Wieder sperren" })}</button>} />
      <State data={data} failed={failed} onRetry={() => void load()}>
        {data && "off" in data && (
          <p role="alert" className="max-w-[64ch] text-amber-300">
            {data.off === "no_key" ? text({ en: "DATA_ENCRYPTION_KEY is missing in the .env. Without it nothing can be stored here, and the values from the .env count.", de: "In der .env fehlt DATA_ENCRYPTION_KEY. Ohne ihn lässt sich hier nichts speichern, und es gelten die Werte aus der .env." }) : text({ en: "The settings have not been taken over yet. Please run the migrations of the database and restart the website.", de: "Die Einstellungen wurden noch nicht übernommen. Bitte führ die Migrationen der Datenbank aus und starte die Website neu." })}
          </p>
        )}
        {page && (
          <>
            <p className="mb-6 text-foreground/65">{text({ en: `Open until ${new Date(page.until).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}. After that a new code is needed.`, de: `Offen bis ${new Date(page.until).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })} Uhr. Danach braucht es einen neuen Code.` })}</p>
            {page.openDoor && <p role="alert" className="mb-6 max-w-[64ch] border-l-2 border-red-500 pl-5 text-red-300">{text({ en: "SKIP_API_AUTH or a similar switch is on in the .env. It turns off the protection of the interfaces outside of production. Please remove it from the server.", de: "In der .env ist SKIP_API_AUTH oder ein ähnlicher Schalter an. Außerhalb des echten Betriebs schaltet er den Schutz der Schnittstellen ab. Bitte nimm ihn vom Server." })}</p>}
            {!page.alarm && <p className="mb-6 max-w-[64ch] text-amber-300">{text({ en: "Nobody hears about changes yet. Enter a channel or a mail address under Messages.", de: "Noch erfährt niemand von Änderungen. Trag unter Meldungen einen Kanal oder eine Mailadresse ein." })}</p>}
            {page.restart.bot.length > 0 && <Restart who={text({ en: "The bot needs a restart", de: "Der Bot braucht einen Neustart" })} action="restart" keys={page.restart.bot.map(nameOf)} />}
            {page.restart.website.length > 0 && <Restart who={text({ en: "The website needs a restart", de: "Die Website braucht einen Neustart" })} action="restart_frontend" keys={page.restart.website.map(nameOf)} />}

            {reviewing && drafts.length > 0 && (
              <section ref={review} tabIndex={-1} aria-label={text({ en: "Overview of the changes", de: "Übersicht der Änderungen" })} className="mb-8 border-l-2 border-primary pl-5 outline-none">
                <h2 className="font-sans text-xl font-semibold tracking-normal">{text({ en: "This will change", de: "Das ändert sich" })}</h2>
                <ul className="mt-3 space-y-3">
                  {drafts.map((state) => {
                    const entry = settingOf(state.key)!
                    return (
                      <li key={state.key} className="break-words">
                        <p className="font-medium">{text(entry.name)}{entry.restart && <span className="font-normal text-foreground/60"> · {text({ en: "after a restart", de: "nach einem Neustart" })}</span>}</p>
                        <p><ChangeWords entry={entry} before={state.now} after={state.draft!} />{state.draftBy && <span className="text-foreground/60"> · {state.draftBy}</span>}</p>
                        {page.renew.includes(state.key) && <p className="text-amber-300">{text({ en: "Has to be entered again.", de: "Muss neu eingegeben werden." })}</p>}
                      </li>
                    )
                  })}
                </ul>
                {page.renew.filter((key) => !values.get(key)?.draft).map((key) => <p key={key} className="mt-3 text-amber-300">{text({ en: `${nameOf(key)} has to be entered again, because its address changes.`, de: `${nameOf(key)} muss neu eingegeben werden, weil sich die Adresse dazu ändert.` })}</p>)}
                <div className="mt-5 flex flex-wrap gap-2.5">
                  <button type="button" disabled={busy || page.renew.length > 0} onClick={() => void apply()} className="btn btn-flow disabled:opacity-50">{text({ en: "Apply", de: "Übernehmen" })}</button>
                  <button type="button" onClick={() => setReviewing(false)} className="btn btn-line">{text({ en: "Back", de: "Zurück" })}</button>
                </div>
              </section>
            )}

            <Choices label={text({ en: "View", de: "Ansicht" })} value={view} onChange={(next) => { setView(next); setReviewing(false) }} options={[
              { value: "values", label: text({ en: "Settings", de: "Einstellungen" }) },
              { value: "history", label: text({ en: "History", de: "Verlauf" }) },
              { value: "backup", label: text({ en: "Backup", de: "Sicherung" }) },
              { value: "fixed", label: text({ en: "Stays in the .env", de: "Bleibt in der .env" }) },
            ]} />
            <div className="mt-7">
              {view === "history" && <SettingsHistory history={page.history} busy={busy} onUndo={(version) => void undo(version)} />}
              {view === "backup" && <SettingsBackup mayBackUp={page.mayBackUp} busy={busy} send={act} onRestored={() => void load()} />}
              {view === "fixed" && <SettingsFixed fixed={page.fixed} />}
              {view === "values" && (
                <>
                  <div className="max-w-md"><SearchField label={text({ en: "Search settings", de: "Einstellungen suchen" })} value={q} onChange={setQ} /></div>
                  {!wanted && <div className="mt-5"><Choices label={text({ en: "Area", de: "Bereich" })} value={area} onChange={setArea} options={SETTING_AREAS.map((value) => ({ value, label: text(AREA_WORDS[value]), count: drafts.filter((state) => settingOf(state.key)?.area === value).length }))} /></div>}
                  {!wanted && page.probed.includes(area) && (
                    <div className="mt-6">
                      <button type="button" disabled={busy} onClick={() => void test()} className="btn btn-sm btn-line disabled:opacity-50">{text({ en: "Test this area", de: "Diesen Bereich testen" })}</button>
                      {drafts.length > 0 && <span className="ml-3 text-foreground/60">{text({ en: "with the prepared changes", de: "mit den vorgemerkten Änderungen" })}</span>}
                      <ul role="status" className="mt-3 space-y-1">
                        {results?.area === area && results.list.map((entry, index) => <li key={`${entry.what}-${index}`} className="break-words">{text(PROBE_WORDS[entry.what])}{entry.which && ` ${entry.which}`}: <span className={entry.result === "ok" ? "text-emerald-400" : entry.result === "missing" ? "text-foreground/60" : "text-amber-300"}>{text(RESULT_WORDS[entry.result])}</span></li>)}
                      </ul>
                    </div>
                  )}
                  {found.length === 0 && <p className="mt-6 text-foreground/65">{text({ en: "Nothing found.", de: "Nichts gefunden." })}</p>}
                  <ul className="mt-5">
                    {found.map((entry) => {
                      const state = values.get(entry.key)
                      return state && <SettingEntry key={entry.key} entry={entry} state={state} renew={page.renew.includes(entry.key)} busy={busy} onSave={(value) => change(entry.key, value)} onDrop={() => void drop(entry.key)} />
                    })}
                  </ul>
                </>
              )}
            </div>

            {drafts.length > 0 && !reviewing && (
              <div className="sticky bottom-[calc(var(--panel-dock,0px)+0.75rem)] z-30 mt-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-xl border border-border bg-[#2a1848] px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.6)]">
                <p role="status" className="min-w-0">{drafts.length === 1 ? text({ en: "1 change is prepared and does not count yet.", de: "1 Änderung ist vorgemerkt und gilt noch nicht." }) : text({ en: `${drafts.length} changes are prepared and do not count yet.`, de: `${drafts.length} Änderungen sind vorgemerkt und gelten noch nicht.` })}</p>
                <div className="flex flex-wrap items-center gap-2.5">
                  <SureButton disabled={busy} question={text({ en: "Drop all?", de: "Alle verwerfen?" })} yes={text({ en: "Yes", de: "Ja" })} onYes={() => drop()}>{text({ en: "Drop", de: "Verwerfen" })}</SureButton>
                  <button type="button" onClick={() => { setReviewing(true); window.scrollTo({ top: 0 }) }} className="btn btn-sm btn-flow">{text({ en: "Look and apply", de: "Ansehen und übernehmen" })}</button>
                </div>
              </div>
            )}
          </>
        )}
      </State>
    </>
  )
}

function Restart({ who, action, keys }: { who: string; action: "restart" | "restart_frontend"; keys: string[] }) {
  const text = useText()
  const { run, busy } = useTeamAction()
  return (
    <section className="mb-6 border-l-2 border-amber-400 pl-5">
      <p className="font-semibold">{who}</p>
      <p className="mt-1 max-w-[64ch] break-words text-foreground/75">{text({ en: "It reads these values only at its start: ", de: "Diese Werte werden nur beim Start gelesen: " })}{keys.join(", ")}.</p>
      <div className="mt-3">
        <SureButton
          disabled={busy}
          question={action === "restart" ? text({ en: "The music pauses everywhere for about a minute. Restart now?", de: "Die Musik macht überall etwa eine Minute Pause. Jetzt neu starten?" }) : text({ en: "Website and Control Panel are gone for a moment. Restart now?", de: "Website und Control Panel sind kurz weg. Jetzt neu starten?" })}
          yes={text({ en: "Restart", de: "Neu starten" })}
          onYes={() => run("/api/admin/bot-control", "POST", { action }, text({ en: "The restart is on its way", de: "Der Neustart läuft" }))}
        >
          {text({ en: "Restart", de: "Neu starten" })}
        </SureButton>
      </div>
    </section>
  )
}

/** Asks for the code of the authenticator app before anything is shown. */
function Door({ gate, busy, onCode }: { gate: Gate; busy: boolean; onCode: (_code: string) => Promise<void> }) {
  const text = useText()
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    await onCode(String(new FormData(form).get("code") ?? "").replace(/\s/g, ""))
    form.reset()
  }
  if (gate === "two_factor_setup")
    return (
      <section className="max-w-[64ch]">
        <Heading>{text({ en: "First set up two-factor sign-in", de: "Richte zuerst die Zwei-Faktor-Anmeldung ein" })}</Heading>
        <p className="text-foreground/75">{text({ en: "The passwords of VectoBeat are kept here. That is why this page only opens with a code from an app on your phone. You switch it on in your account, it takes two minutes.", de: "Hier liegen die Zugänge von VectoBeat. Deshalb öffnet sich diese Seite nur mit einem Code aus einer App auf deinem Handy. Einschalten kannst du das in deinem Konto, es dauert zwei Minuten." })}</p>
        <Link href="/account?tab=security" className="btn btn-flow mt-5">{text({ en: "Set up in the account", de: "Im Konto einrichten" })}</Link>
      </section>
    )
  return (
    <form onSubmit={(event) => void submit(event)} className="grid max-w-md gap-5">
      <p className="text-foreground/75">{text({ en: "Please enter the code from your authenticator app. The settings then stay open for ten minutes.", de: "Bitte gib den Code aus deiner Authenticator-App ein. Danach bleiben die Einstellungen zehn Minuten offen." })}</p>
      <Labelled label={text({ en: "Code", de: "Code" })}><input name="code" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} className="field font-mono text-lg tracking-[0.3em]" /></Labelled>
      <button type="submit" disabled={busy} className="btn btn-flow justify-self-start disabled:opacity-50">{busy ? text({ en: "Checking …", de: "Wird geprüft …" }) : text({ en: "Open the settings", de: "Einstellungen öffnen" })}</button>
    </form>
  )
}
