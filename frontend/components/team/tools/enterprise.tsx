"use client"

import { useState, type FormEvent } from "react"
import { Empty, Switch } from "@/components/panel/ui"
import { useText } from "@/lib/ui-language"
import { AreaHeader, Heading, Labelled, Line, State, SureButton, useTeamAction, useTeamData } from "../parts"

type Setting = { id: string; guildId: string; domain: string | null; ssoEnabled: boolean; ssoProvider: string | null; ssoConfig: unknown; branding: unknown }
const PROVIDERS = ["Okta", "AzureAD", "Auth0", "GoogleWorkspace", "Custom"]
const show = (value: unknown) => (value ? JSON.stringify(value, null, 2) : "")
const read = (value: FormDataEntryValue | null) => (String(value ?? "").trim() ? JSON.parse(String(value)) : null)

export function EnterpriseTool() {
  const text = useText()
  const { data, failed, reload } = useTeamData<Setting[]>("/api/admin/enterprise")
  const { run, busy } = useTeamAction()
  const [editing, setEditing] = useState<Setting | "new" | null>(null)
  const remove = async (id: string) => {
    if (await run(`/api/admin/enterprise?id=${encodeURIComponent(id)}`, "DELETE", {}, text({ en: "Removed", de: "Entfernt" }))) await reload()
  }
  return (
    <>
      <AreaHeader area="enterprise" actions={!editing && <button type="button" onClick={() => setEditing("new")} className="btn btn-flow">{text({ en: "Add a server", de: "Server hinzufügen" })}</button>} />
      {editing ? (
        <Editor
          key={editing === "new" ? "new" : editing.id}
          setting={editing === "new" ? null : editing}
          busy={busy}
          onClose={() => setEditing(null)}
          onSave={async (fields) => {
            if (!(await run("/api/admin/enterprise", "POST", fields, text({ en: "Saved", de: "Gespeichert" })))) return
            setEditing(null)
            await reload()
          }}
        />
      ) : (
        <State data={data} failed={failed} onRetry={reload}>
          {data?.length === 0 && <Empty title={text({ en: "No server with its own look yet", de: "Noch kein Server mit eigenem Auftritt" })} />}
          <ul>
            {data?.map((setting) => (
              <Line
                key={setting.id}
                title={setting.domain ?? text({ en: "Without its own address", de: "Ohne eigene Adresse" })}
                side={
                  <>
                    <button type="button" onClick={() => setEditing(setting)} className="btn btn-sm btn-line">{text({ en: "Change", de: "Ändern" })}</button>
                    <SureButton disabled={busy} question={text({ en: "Remove everything for this server?", de: "Alles für diesen Server entfernen?" })} yes={text({ en: "Remove", de: "Entfernen" })} onYes={() => remove(setting.id)}>{text({ en: "Remove", de: "Entfernen" })}</SureButton>
                  </>
                }
              >
                {text({ en: "Server ", de: "Server " })}{setting.guildId}{setting.ssoEnabled && text({ en: `, sign-in through ${setting.ssoProvider}`, de: `, Anmeldung über ${setting.ssoProvider}` })}
              </Line>
            ))}
          </ul>
        </State>
      )}
    </>
  )
}

function Editor({ setting, busy, onSave, onClose }: { setting: Setting | null; busy: boolean; onSave: (_fields: Record<string, unknown>) => Promise<void>; onClose: () => void }) {
  const text = useText()
  const [sso, setSso] = useState(setting?.ssoEnabled ?? false)
  const [wrong, setWrong] = useState(false)
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    try {
      const fields = { guildId: String(form.get("guildId")).trim(), domain: String(form.get("domain")).trim() || null, ssoEnabled: sso, ssoProvider: sso ? form.get("provider") : (setting?.ssoProvider ?? null), ssoConfig: sso ? read(form.get("config")) : setting?.ssoConfig, branding: read(form.get("branding")) }
      setWrong(false)
      void onSave(fields)
    } catch {
      setWrong(true)
    }
  }
  return (
    <form onSubmit={submit} className="grid max-w-2xl gap-5">
      <Heading>{setting ? text({ en: "Change server", de: "Server ändern" }) : text({ en: "Add a server", de: "Server hinzufügen" })}</Heading>
      <Labelled label={text({ en: "Server ID", de: "Server-ID" })}><input name="guildId" required pattern="\d{5,20}" defaultValue={setting?.guildId} readOnly={Boolean(setting)} inputMode="numeric" className="field" /></Labelled>
      <Labelled label={text({ en: "Own address", de: "Eigene Adresse" })} hint={text({ en: "For example music.company.com. May stay empty.", de: "Zum Beispiel musik.firma.de. Darf leer bleiben." })}><input name="domain" defaultValue={setting?.domain ?? ""} className="field" /></Labelled>
      <div className="flex items-center justify-between gap-6">
        <span className="font-medium">{text({ en: "Sign in with the account of the company", de: "Mit dem Firmenkonto anmelden" })}</span>
        <Switch checked={sso} onChange={setSso} label={text({ en: "Sign in with the account of the company", de: "Mit dem Firmenkonto anmelden" })} />
      </div>
      {sso && (
        <>
          <Labelled label={text({ en: "Service", de: "Dienst" })}>
            <select name="provider" defaultValue={setting?.ssoProvider ?? "Okta"} className="field">{PROVIDERS.map((name) => <option key={name} value={name}>{name === "Custom" ? text({ en: "Another one", de: "Ein anderer" }) : name}</option>)}</select>
          </Labelled>
          <Labelled label={text({ en: "Details from the service (JSON)", de: "Angaben des Dienstes (JSON)" })}><textarea name="config" rows={5} defaultValue={show(setting?.ssoConfig)} spellCheck={false} className="field font-mono" /></Labelled>
        </>
      )}
      <Labelled label={text({ en: "Logo and colours (JSON)", de: "Logo und Farben (JSON)" })} hint={'{ "logo": "https://…", "colors": { "primary": "#ff8a1e" } }'}><textarea name="branding" rows={5} defaultValue={show(setting?.branding)} spellCheck={false} className="field font-mono" /></Labelled>
      {wrong && <p role="alert" className="text-amber-300">{text({ en: "One of the JSON fields has a typing error.", de: "In einem der JSON-Felder steckt ein Tippfehler." })}</p>}
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="btn btn-flow disabled:opacity-50">{text({ en: "Save", de: "Speichern" })}</button>
        <button type="button" onClick={onClose} className="btn btn-line">{text({ en: "Cancel", de: "Abbrechen" })}</button>
      </div>
    </form>
  )
}
