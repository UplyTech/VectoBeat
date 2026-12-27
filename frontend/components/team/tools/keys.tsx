"use client"

import { useState, type FormEvent } from "react"
import { useText } from "@/lib/ui-language"
import { AreaHeader, Choices, Heading, Labelled, Line, SearchField, State, SureButton, useTeamAction, useTeamData } from "../parts"

type Service = { id: string; label: string; envVar: string; description: string; required: boolean; configured: boolean; lastFour: string | null }

export function KeysTool() {
  const text = useText()
  const { data, failed, reload } = useTeamData<{ keys: Service[] }>("/api/admin/system-tokens")
  const { run, busy } = useTeamAction()
  const [fresh, setFresh] = useState<{ name: string; value: string } | null>(null)
  const replace = async (service: Service) => {
    const answer = await run<{ key: string; envVar: string }>("/api/admin/system-tokens", "POST", { service: service.id })
    if (!answer) return
    setFresh({ name: answer.envVar, value: answer.key })
    await reload()
  }
  const forDeveloper = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const label = String(new FormData(form).get("label"))
    const answer = await run<{ token: string }>("/api/admin/developer-keys", "POST", { label })
    if (!answer) return
    setFresh({ name: label, value: answer.token })
    form.reset()
  }
  return (
    <>
      <AreaHeader area="keys" />
      {fresh && (
        <div role="status" className="mb-8 border-l-2 border-primary pl-5">
          <p className="font-semibold">{text({ en: `New key for ${fresh.name}`, de: `Neuer Schlüssel für ${fresh.name}` })}</p>
          <p className="mt-1 break-all font-mono">{fresh.value}</p>
          <p className="mt-2 max-w-[60ch] text-foreground/65">{text({ en: "You see it only now. Copy it before you leave the page.", de: "Du siehst ihn nur jetzt. Kopier ihn, bevor du die Seite verlässt." })}</p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button type="button" onClick={() => void navigator.clipboard?.writeText(fresh.value)} className="btn btn-sm btn-line">{text({ en: "Copy", de: "Kopieren" })}</button>
            <button type="button" onClick={() => setFresh(null)} className="btn btn-sm btn-line">{text({ en: "Done", de: "Fertig" })}</button>
          </div>
        </div>
      )}
      <Heading>{text({ en: "Between website and bot", de: "Zwischen Website und Bot" })}</Heading>
      <State data={data} failed={failed} onRetry={reload}>
        <ul>
          {data?.keys.map((service) => (
            <Line
              key={service.id}
              title={service.envVar}
              side={<SureButton disabled={busy} question={text({ en: "The old one stops working. Replace?", de: "Der alte gilt dann nicht mehr. Ersetzen?" })} yes={text({ en: "Replace", de: "Ersetzen" })} onYes={() => replace(service)}>{service.configured ? text({ en: "Replace", de: "Ersetzen" }) : text({ en: "Create", de: "Anlegen" })}</SureButton>}
            >
              {service.configured ? text({ en: `There, ends in ${service.lastFour}`, de: `Vorhanden, endet auf ${service.lastFour}` }) : service.required ? <span className="text-amber-300">{text({ en: "Missing, but needed", de: "Fehlt, wird aber gebraucht" })}</span> : text({ en: "Not in use", de: "Nicht in Gebrauch" })}
            </Line>
          ))}
        </ul>
      </State>
      <Heading>{text({ en: "For a developer outside the team", de: "Für Entwickler außerhalb des Teams" })}</Heading>
      <form onSubmit={(event) => void forDeveloper(event)} className="flex max-w-2xl flex-wrap items-end gap-3">
        <div className="min-w-0 flex-1 basis-64"><Labelled label={text({ en: "For whom?", de: "Für wen?" })}><input name="label" required maxLength={100} className="field" /></Labelled></div>
        <button type="submit" disabled={busy} className="btn btn-line disabled:opacity-50">{text({ en: "Create key", de: "Schlüssel anlegen" })}</button>
      </form>
      <Values />
    </>
  )
}

function Values() {
  const text = useText()
  const [target, setTarget] = useState<"frontend" | "bot">("frontend")
  const [q, setQ] = useState("")
  const [name, setName] = useState("")
  const { data, failed, reload } = useTeamData<{ entries: Array<{ key: string; set: boolean }> }>("/api/admin/env", { target })
  const { run, busy } = useTeamAction()
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const value = String(new FormData(form).get("value"))
    if (!(await run("/api/admin/env", "PATCH", { target, updates: [{ key: name.trim(), value }] }, text({ en: "Written. It counts after the next restart.", de: "Eingetragen. Es gilt nach dem nächsten Neustart." })))) return
    setName("")
    form.reset()
    await reload()
  }
  const found = data?.entries.filter((entry) => entry.key.toLowerCase().includes(q.trim().toLowerCase())) ?? []
  return (
    <>
      <Heading>{text({ en: "Values on the server", de: "Werte auf dem Server" })}</Heading>
      <Choices label={text({ en: "For", de: "Für" })} value={target} onChange={setTarget} options={[{ value: "frontend", label: text({ en: "Website", de: "Website" }) }, { value: "bot", label: text({ en: "Bot", de: "Bot" }) }]} />
      <form onSubmit={(event) => void save(event)} className="mt-5 grid max-w-3xl items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <Labelled label={text({ en: "Name", de: "Name" })}><input value={name} onChange={(event) => setName(event.target.value.toUpperCase())} required pattern="[A-Z][A-Z0-9_]+" className="field font-mono" /></Labelled>
        <Labelled label={text({ en: "New value", de: "Neuer Wert" })}><input name="value" type="password" autoComplete="new-password" className="field" /></Labelled>
        <button type="submit" disabled={busy || !name.trim()} className="btn btn-line min-h-11 disabled:opacity-50">{text({ en: "Write", de: "Eintragen" })}</button>
      </form>
      <div className="mt-6 max-w-md"><SearchField label={text({ en: "Search names", de: "Namen suchen" })} value={q} onChange={setQ} /></div>
      <div className="mt-4">
        <State data={data} failed={failed} onRetry={reload}>
          <ul className="grid gap-x-12 md:grid-cols-2">
            {found.map((entry) => (
              <li key={entry.key} className="border-t border-border/70">
                <button type="button" onClick={() => setName(entry.key)} title={text({ en: "Enter a new value", de: "Neuen Wert eintragen" })} className="flex min-h-11 w-full items-center justify-between gap-4 text-left hover:text-primary">
                  <span className="min-w-0 break-all font-mono text-[15px]">{entry.key}</span>
                  <span className={entry.set ? "shrink-0 text-foreground/60" : "shrink-0 text-amber-300"}>{entry.set ? text({ en: "entered", de: "eingetragen" }) : text({ en: "empty", de: "leer" })}</span>
                </button>
              </li>
            ))}
          </ul>
        </State>
      </div>
    </>
  )
}
