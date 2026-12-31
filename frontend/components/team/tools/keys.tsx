"use client"

import { useState, type FormEvent } from "react"
import { useText } from "@/lib/ui-language"
import { AreaHeader, Heading, Labelled, Line, State, SureButton, useTeamAction, useTeamData } from "../parts"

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
    </>
  )
}
