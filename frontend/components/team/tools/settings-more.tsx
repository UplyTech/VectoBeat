"use client"

import { useState, type FormEvent } from "react"
import { saveFile } from "@/components/panel/use-panel-request"
import { FIXED, FIXED_REASONS, settingOf, type FixedReason } from "@/lib/settings/catalog"
import type { SettingsPage } from "@/lib/settings/store"
import { useText } from "@/lib/ui-language"
import { Ago, Heading, Labelled, SearchField, SureButton } from "../parts"
import { ChangeWords } from "./settings-entry"

type Send = <R>(_action: string, _data: Record<string, unknown>) => Promise<R | null>

export function SettingsHistory({ history, busy, onUndo }: { history: SettingsPage["history"]; busy: boolean; onUndo: (_version: number) => void }) {
  const text = useText()
  return (
    <>
      <p className="mb-5 max-w-[64ch] text-foreground/70">{text({ en: "The last 50 changes, for 90 days at most. Taking one back prepares the old values. They count once you apply them.", de: "Die letzten 50 Änderungen, höchstens 90 Tage lang. Beim Zurücknehmen werden die alten Werte vorgemerkt. Sie gelten, sobald du sie übernimmst." })}</p>
      {history.length === 0 && <p className="text-foreground/65">{text({ en: "Nothing has been changed yet.", de: "Bisher wurde nichts geändert." })}</p>}
      <ul>
        {history.map((revision) => (
          <li key={revision.version} className="border-t border-border/70 py-4">
            <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
              <div className="min-w-0 flex-1 basis-64">
                <p className="font-semibold">{revision.kind === "env" ? text({ en: "Taken over from the .env", de: "Aus der .env übernommen" }) : (revision.by ?? text({ en: "Somebody from the team", de: "Jemand aus dem Team" }))}</p>
                <Ago at={revision.at} className="text-foreground/60" />
              </div>
              {revision.kind === "panel" && <SureButton disabled={busy} question={text({ en: "Prepare the old values?", de: "Die alten Werte vormerken?" })} yes={text({ en: "Yes", de: "Ja" })} onYes={() => onUndo(revision.version)}>{text({ en: "Take back", de: "Zurücknehmen" })}</SureButton>}
            </div>
            <details className="mt-2">
              <summary className="min-h-9 cursor-pointer py-1.5 text-foreground/70 hover:text-primary">{revision.changes.length === 1 ? text({ en: "1 value", de: "1 Wert" }) : text({ en: `${revision.changes.length} values`, de: `${revision.changes.length} Werte` })}</summary>
              <ul className="mt-1 space-y-1.5">
                {revision.changes.map((change) => {
                  const entry = settingOf(change.key)
                  return entry && <li key={change.key} className="break-words">{text(entry.name)}: <ChangeWords entry={entry} before={change.before} after={change.after} /></li>
                })}
              </ul>
            </details>
          </li>
        ))}
      </ul>
    </>
  )
}

export function SettingsBackup({ mayBackUp, busy, send, onRestored }: { mayBackUp: boolean; busy: boolean; send: Send; onRestored: () => void }) {
  const text = useText()
  const [result, setResult] = useState<{ count: number; left: string[] } | null>(null)
  const [unlike, setUnlike] = useState(false)
  const download = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const { password, again } = Object.fromEntries(new FormData(form))
    setUnlike(password !== again)
    if (password !== again) return
    const answer = await send<{ file: object }>("backup", { password })
    if (!answer) return
    saveFile(new Blob([JSON.stringify(answer.file, null, 2)], { type: "application/json" }), `vectobeat-settings-${new Date().toISOString().slice(0, 10)}.json`)
    form.reset()
  }
  const restore = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const file = fields.get("file")
    const content: unknown = file instanceof File && file.size < 1_000_000 ? await file.text().then(JSON.parse).catch(() => null) : null
    const answer = await send<{ count: number; left: string[] }>("restore", { file: content, password: fields.get("password") })
    if (!answer) return
    setResult(answer)
    form.reset()
    onRestored()
  }
  const password = { type: "password", required: true, minLength: 12, maxLength: 200, autoComplete: "new-password", className: "field" } as const
  return (
    <>
      <Heading>{text({ en: "Download a backup", de: "Sicherung herunterladen" })}</Heading>
      {mayBackUp ? (
        <form onSubmit={(event) => void download(event)} className="grid max-w-2xl gap-5">
          <p className="text-foreground/75">{text({ en: "The file holds all settings, passwords too. It is encrypted with the password you choose here. Whoever has both can read everything, and without the password nobody can open it, not even we.", de: "In der Datei stehen alle Einstellungen, auch die Passwörter. Sie ist mit dem Passwort verschlüsselt, das du hier wählst. Wer beides hat, kann alles lesen, und ohne das Passwort bekommt sie niemand auf, auch wir nicht." })}</p>
          <Labelled label={text({ en: "Password for the file", de: "Passwort für die Datei" })} hint={text({ en: "At least 12 characters.", de: "Mindestens 12 Zeichen." })}><input name="password" {...password} /></Labelled>
          <Labelled label={text({ en: "Once more", de: "Noch einmal" })}><input name="again" {...password} /></Labelled>
          {unlike && <p role="alert" className="text-amber-300">{text({ en: "The two passwords differ.", de: "Die beiden Passwörter sind verschieden." })}</p>}
          <button type="submit" disabled={busy} className="btn btn-line justify-self-start disabled:opacity-50">{text({ en: "Download", de: "Herunterladen" })}</button>
        </form>
      ) : (
        <p className="max-w-[64ch] text-foreground/70">{text({ en: "Only the owner can download a backup, because all passwords are in it.", de: "Eine Sicherung kann nur der Besitzer herunterladen, weil alle Passwörter darin stehen." })}</p>
      )}
      <Heading>{text({ en: "Load a backup", de: "Sicherung einspielen" })}</Heading>
      <form onSubmit={(event) => void restore(event)} className="grid max-w-2xl gap-5">
        <p className="text-foreground/75">{text({ en: "The values from the file are prepared. You see them first and apply them yourself.", de: "Die Werte aus der Datei werden vorgemerkt. Du siehst sie erst und übernimmst sie dann selbst." })}</p>
        <Labelled label={text({ en: "File", de: "Datei" })}><input name="file" type="file" accept="application/json,.json" required className="field" /></Labelled>
        <Labelled label={text({ en: "Password of the file", de: "Passwort der Datei" })}><input name="password" {...password} autoComplete="off" /></Labelled>
        {result && (
          <p role="status">
            {result.count === 0 ? text({ en: "The file has the same values as now.", de: "In der Datei stehen dieselben Werte wie jetzt." }) : result.count === 1 ? text({ en: "1 change is prepared.", de: "1 Änderung ist vorgemerkt." }) : text({ en: `${result.count} changes are prepared.`, de: `${result.count} Änderungen sind vorgemerkt.` })}
            {result.left.length > 0 && <> {text({ en: "Left out, because they do not fit any more: ", de: "Weggelassen, weil sie nicht mehr passen: " })}<span className="break-all font-mono text-base">{result.left.join(", ")}</span></>}
          </p>
        )}
        <button type="submit" disabled={busy} className="btn btn-line justify-self-start disabled:opacity-50">{text({ en: "Open the file", de: "Datei öffnen" })}</button>
      </form>
    </>
  )
}

/** What stays in the .env: only whether it is there, and why it cannot be changed here. */
export function SettingsFixed({ fixed }: { fixed: Array<{ key: string; set: boolean }> }) {
  const text = useText()
  const [q, setQ] = useState("")
  const isSet = new Map(fixed.map((entry) => [entry.key, entry.set]))
  const found = FIXED.filter((entry) => entry.key.toLowerCase().includes(q.trim().toLowerCase()))
  const reasons = (Object.keys(FIXED_REASONS) as FixedReason[]).filter((reason) => found.some((entry) => entry.reason === reason))
  return (
    <>
      <p className="mb-5 max-w-[64ch] text-foreground/70">{text({ en: "These values stay in the .env on the server. Here you only see whether they are there. Many are not needed.", de: "Diese Werte bleiben in der .env auf dem Server. Hier siehst du nur, ob sie da sind. Viele davon braucht es nicht." })}</p>
      <div className="max-w-md"><SearchField label={text({ en: "Search names", de: "Namen suchen" })} value={q} onChange={setQ} /></div>
      {reasons.map((reason) => (
        <section key={reason} className="mt-8">
          <p className="max-w-[64ch] font-medium">{text(FIXED_REASONS[reason])}</p>
          <ul className="mt-3 grid gap-x-12 md:grid-cols-2">
            {found.filter((entry) => entry.reason === reason).map(({ key }) => (
              <li key={key} className="flex min-h-11 items-center justify-between gap-4 border-t border-border/70 py-2">
                <span className="min-w-0 break-all font-mono text-base">{key}</span>
                <span className={isSet.get(key) ? "shrink-0 text-foreground/80" : "shrink-0 text-foreground/50"}>{isSet.get(key) ? text({ en: "set", de: "gesetzt" }) : text({ en: "missing", de: "fehlt" })}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
