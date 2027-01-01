"use client"

import { useEffect } from "react"
import { useUndo } from "@/components/panel/undo"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import { AREA_WORDS, settingOf, SETTING_AREAS, SETTINGS } from "@/lib/settings/catalog"
import { useLocale, useText } from "@/lib/ui-language"
import { AreaHeader, Choices, SearchField, State, SureButton, useProblem } from "../parts"
import { SettingEntry } from "./settings-entry"
import { SettingsBackup, SettingsFixed, SettingsHistory } from "./settings-more"
import { useSettingsData } from "./settings/use-settings-data"
import { Door } from "./settings/door"
import { settingsActions } from "./settings/settings-actions"
import { Restart } from "./settings/restart"
import { SettingsReview } from "./settings/settings-review"
import { PROBE_WORDS, RESULT_WORDS } from "./settings/words"

export function SettingsTool() {
  const text = useText()
  const locale = useLocale()
  const ask = usePanelRequest()
  const problem = useProblem()
  const { say, complain } = useUndo()
  const {
    reviewing, review, gate, busy, act, load, send, setData, setReviewing, page,
    setResults, area, q, setGate, data, failed, view, setView, setQ, setArea,
    results,
  } = useSettingsData({ ask, problem, complain })
  useEffect(() => {
    if (reviewing) review.current?.focus()
  }, [reviewing])

  if (gate) return <><AreaHeader area="settings" /><Door gate={gate} busy={busy} onCode={async (code) => { if (await act("confirm", { code })) await load() }} /></>

  const { apply, undo, test, change, drop } = settingsActions({ send, setData, setReviewing, act, page, load, setResults, say, text, area })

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
              <SettingsReview {...{ review, drafts, page, values, nameOf, busy, apply, setReviewing }} />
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
