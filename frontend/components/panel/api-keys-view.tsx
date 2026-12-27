"use client"

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { ChevronDown, KeyRound } from "lucide-react"
import { CopyLink } from "./copy-link"
import { SettingRow } from "./feature-settings"
import { Block, Empty, PlanLock, ViewHeader } from "./ui"
import { useUndo } from "./undo"
import { usePanelRequest } from "./use-panel-request"
import { DEFAULT_API_SCOPES } from "@/lib/api-scopes"
import { useLocale, useText, useUiLanguage } from "@/lib/ui-language"

type Key = { id: string; label: string; lastFour: string; createdAt: string; rotatedAt?: string | null; lastUsedAt?: string | null; scopes: string[]; status: "active" | "disabled"; expiresAt?: string | null; leakDetected?: boolean }
type Problem = { en: string; de: string }
const PATH = "/api/control-panel/api-tokens"
const LIMIT = 10
const FAILED: Problem = { en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }
const RIGHTS: Array<{ value: string; name: { en: string; de: string }; hint: { en: string; de: string } }> = [
  { value: "queue.read", name: { en: "Read the queue", de: "Warteschlange lesen" }, hint: { en: "See what is playing and what comes next", de: "Sehen, was läuft und was als Nächstes kommt" } },
  { value: "queue.write", name: { en: "Change the queue", de: "Warteschlange ändern" }, hint: { en: "Add, remove and move songs", de: "Lieder hinzufügen, entfernen und verschieben" } },
  { value: "automation.manage", name: { en: "Automation", de: "Automatisierung" }, hint: { en: "Start automatic actions and read their log", de: "Automatische Aktionen starten und ihr Protokoll lesen" } },
  { value: "integrations.manage", name: { en: "Events", de: "Ereignisse" }, hint: { en: "Send a test event to your address", de: "Ein Test-Ereignis an deine Adresse schicken" } },
]

/** `locked`: the plan has no API. Keys from an earlier plan can still be switched off and deleted. */
export function ApiKeysView({ guildId, locked, expiryDays, onExpiryDays }: { guildId: string; locked: boolean; expiryDays: number; onExpiryDays: (_days: number) => void }) {
  const text = useText()
  const ask = usePanelRequest()
  const { say } = useUndo()
  const [keys, setKeys] = useState<Key[] | null>(null)
  const [creating, setCreating] = useState(false)
  const [name, setName] = useState("")
  const [rights, setRights] = useState<string[]>([...DEFAULT_API_SCOPES])
  const [secret, setSecret] = useState<{ label: string; value: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const field = useRef<HTMLInputElement>(null)

  const attempt = useCallback(async (work: () => Promise<void>) => {
    setBusy(true)
    setProblem(null)
    try {
      await work()
    } catch {
      setProblem(FAILED)
    }
    setBusy(false)
  }, [])
  // Plans without the API are refused by the server; then there is nothing to show.
  useEffect(() => void attempt(async () => setKeys((await ask<{ tokens?: Key[] }>(PATH, { data: { guildId } }).catch((failure) => { if (locked) return {} as { tokens?: Key[] }; throw failure })).tokens ?? [])), [ask, attempt, guildId, locked])
  useEffect(() => {
    if (creating) field.current?.focus()
  }, [creating])

  const create = (event: FormEvent) => {
    event.preventDefault()
    void attempt(async () => {
      const { token, record } = await ask<{ token: string; record: Key }>(PATH, { method: "POST", data: { guildId, label: name.trim(), scopes: rights } })
      setKeys((old) => [...(old ?? []), record])
      setSecret({ label: record.label, value: token })
      setCreating(false)
      setName("")
      setRights([...DEFAULT_API_SCOPES])
    })
  }
  const change = (key: Key, action: string, more: Record<string, unknown> = {}, back?: () => void) =>
    attempt(async () => {
      const { token, record } = await ask<{ token?: string; record: Key }>(PATH, { method: "PATCH", data: { guildId, tokenId: key.id, action, ...more } })
      setKeys((old) => (old ?? []).map((entry) => (entry.id === record.id ? record : entry)))
      if (token) setSecret({ label: record.label, value: token })
      else say(text({ en: "Saved.", de: "Gespeichert." }), back)
    })
  const remove = (key: Key) =>
    attempt(async () => {
      await ask(PATH, { method: "DELETE", data: { guildId, tokenId: key.id } })
      setKeys((old) => (old ?? []).filter((entry) => entry.id !== key.id))
      say(text({ en: `Key “${key.label}” deleted.`, de: `Schlüssel „${key.label}“ gelöscht.` }))
    })
  const saveDays = (days: number, undoable: boolean) =>
    attempt(async () => {
      const answer = await ask<{ ttlDays?: number }>("/api/control-panel/api-tokens/policy", { method: "POST", data: { guildId, ttlDays: days } })
      const before = expiryDays
      onExpiryDays(answer.ttlDays ?? days)
      say(undoable ? text({ en: "Saved.", de: "Gespeichert." }) : text({ en: "Back to how it was.", de: "Wieder wie vorher." }), undoable ? () => saveDays(before, false) : undefined)
    })

  const full = (keys?.length ?? 0) >= LIMIT
  const days = [...new Set([0, 30, 90, 180, 365, expiryDays])].sort((a, b) => a - b)
  return (
    <>
      <ViewHeader
        title={text({ en: "API keys", de: "API-Schlüssel" })}
        intro={text({ en: "Keys for your own programs. Treat them like a password.", de: "Schlüssel für eigene Programme. Behandle sie wie ein Passwort." })}
        actions={<Link href="/developer" className="btn btn-line">{text({ en: "How it works", de: "So funktioniert es" })}</Link>}
      />
      {problem && <p role="alert" className="mb-5 text-amber-300">{text(problem)}</p>}
      <div role="status">
        {secret && (
          <section className="mb-5 rounded-xl border border-emerald-400/60 bg-card p-5 sm:p-6">
            <h2 className="font-sans text-lg font-semibold tracking-normal">{text({ en: `The key “${secret.label}”`, de: `Der Schlüssel „${secret.label}“` })}</h2>
            <p className="mt-1 text-foreground/70">{text({ en: "Copy it now. It is shown only this once.", de: "Kopiere ihn jetzt. Er wird nur dieses eine Mal gezeigt." })}</p>
            <code className="mt-4 block select-all break-all font-mono text-[15px] text-emerald-300">{secret.value}</code>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <CopyLink content={secret.value} label={text({ en: "Copy key", de: "Schlüssel kopieren" })} />
              <button type="button" onClick={() => setSecret(null)} className="btn btn-sm btn-quiet">{text({ en: "I have it", de: "Ich habe ihn" })}</button>
            </div>
          </section>
        )}
      </div>
      {locked && <PlanLock plan="pro">{text({ en: "Read the queue, add songs and receive events in your own code.", de: "Lies die Warteschlange, füg Lieder hinzu und empfang Ereignisse in deinem eigenen Code." })}</PlanLock>}
      {(!locked || Boolean(keys?.length)) && (
      <Block className={locked ? "mt-5" : undefined} title={text({ en: "Your keys", de: "Deine Schlüssel" })}>
        {!keys && !problem && <p role="status" className="text-foreground/60">{text({ en: "Loading keys …", de: "Schlüssel werden geladen …" })}</p>}
        {keys?.length === 0 && !creating && <Empty title={text({ en: "No keys yet", de: "Noch keine Schlüssel" })}>{text({ en: "With a key, your own program can read the queue or add songs.", de: "Mit einem Schlüssel kann dein eigenes Programm die Warteschlange lesen oder Lieder hinzufügen." })}</Empty>}
        <ul>
          {keys?.map((key) => (
            <KeyRow key={key.id} entry={key} busy={busy} onChange={change} onRemove={remove} />
          ))}
        </ul>
        {creating ? (
          <form onSubmit={create} className="mt-5 grid gap-5 border-t border-border pt-5">
            <label className="grid max-w-md gap-1.5 font-medium">
              {text({ en: "What is it for?", de: "Wofür ist er?" })}
              <input ref={field} value={name} onChange={(event) => setName(event.target.value)} maxLength={48} required className="field" placeholder={text({ en: "For example: website", de: "Zum Beispiel: Website" })} />
            </label>
            <fieldset>
              <legend className="mb-2 font-medium">{text({ en: "What may it do?", de: "Was darf er?" })}</legend>
              {RIGHTS.map((right) => (
                <label key={right.value} className="flex min-h-11 cursor-pointer items-start gap-3 py-1.5">
                  <input type="checkbox" checked={rights.includes(right.value)} onChange={(event) => setRights(event.target.checked ? [...rights, right.value] : rights.filter((entry) => entry !== right.value))} className="mt-1 size-4 accent-primary" />
                  <span>
                    <span className="block font-medium">{text(right.name)}</span>
                    <span className="block text-[15px] text-foreground/60">{text(right.hint)}</span>
                  </span>
                </label>
              ))}
            </fieldset>
            <div className="flex flex-wrap gap-2.5">
              <button type="submit" disabled={busy || !name.trim() || !rights.length} className="btn btn-flow disabled:opacity-55">{text({ en: "Create key", de: "Schlüssel erstellen" })}</button>
              <button type="button" onClick={() => setCreating(false)} className="btn btn-quiet">{text({ en: "Cancel", de: "Abbrechen" })}</button>
            </div>
          </form>
        ) : (
          keys && !locked && (
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <button type="button" onClick={() => setCreating(true)} disabled={full} className="btn btn-flow disabled:opacity-55">
                <KeyRound size={18} /> {text({ en: "Create key", de: "Schlüssel erstellen" })}
              </button>
              {full && <p className="text-foreground/65">{text({ en: "10 keys are the limit. Delete one first.", de: "Mehr als 10 Schlüssel gehen nicht. Lösche zuerst einen." })}</p>}
            </div>
          )
        )}
      </Block>
      )}
      {!locked && <details className="group mt-5 rounded-xl border border-border bg-card px-5 sm:px-6">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between font-semibold [&::-webkit-details-marker]:hidden">
          {text({ en: "More", de: "Mehr" })} <ChevronDown aria-hidden size={18} className="transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-border/70 py-4">
          <SettingRow id="key-days" label={text({ en: "New keys expire", de: "Neue Schlüssel laufen ab" })} description={text({ en: "Existing keys stay as they are.", de: "Vorhandene Schlüssel bleiben, wie sie sind." })} wide>
            <select id="key-days" value={expiryDays} disabled={busy} aria-describedby="key-days-hint" onChange={(event) => void saveDays(Number(event.target.value), true)} className="field">
              {days.map((count) => (
                <option key={count} value={count}>
                  {count === 0 ? text({ en: "Never", de: "Nie" }) : text({ en: `After ${count} days`, de: `Nach ${count} Tagen` })}
                </option>
              ))}
            </select>
          </SettingRow>
        </div>
      </details>}
    </>
  )
}

function KeyRow({ entry, busy, onChange, onRemove }: { entry: Key; busy: boolean; onChange: (_key: Key, _action: string, _more?: Record<string, unknown>, _back?: () => void) => void; onRemove: (_key: Key) => void }) {
  const text = useText()
  const locale = useLocale()
  const language = useUiLanguage()
  const [sure, setSure] = useState(false)
  const day = (value: string) => new Date(value).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })
  const used = () => {
    if (!entry.lastUsedAt) return text({ en: "Never used", de: "Noch nie benutzt" })
    const minutes = Math.round((Date.now() - Date.parse(entry.lastUsedAt)) / 60_000)
    const ago = new Intl.RelativeTimeFormat(language, { numeric: "auto" })
    const when = minutes < 60 ? ago.format(-minutes, "minute") : minutes < 1440 ? ago.format(-Math.round(minutes / 60), "hour") : ago.format(-Math.round(minutes / 1440), "day")
    return text({ en: `Last used ${when}`, de: `Zuletzt benutzt ${when}` })
  }
  const setEnd = (expiresAt: string | null, undoable = true) => {
    const before = entry.expiresAt ?? null
    onChange(entry, "set_expiry", { expiresAt }, undoable ? () => setEnd(before, false) : undefined)
  }
  const active = entry.status === "active"
  const today = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)
  return (
    <li className="border-b border-border/70 last:border-0">
      <details className="group">
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-1 py-3.5 [&::-webkit-details-marker]:hidden">
          <span className="min-w-0 flex-1 basis-48">
            <span className="font-semibold group-hover:text-primary">{entry.label}</span>
            {!active && <span className="ml-3 text-amber-300">{entry.leakDetected ? text({ en: "Blocked, others may know it", de: "Gesperrt, andere könnten ihn kennen" }) : text({ en: "Switched off", de: "Abgeschaltet" })}</span>}
            <span className="block text-[15px] text-foreground/60" suppressHydrationWarning>{used()}</span>
          </span>
          <code className="font-mono text-sm text-foreground/60">…{entry.lastFour}</code>
          <ChevronDown aria-hidden size={17} className="text-foreground/50 transition-transform group-open:rotate-180" />
        </summary>
        <div className="grid gap-4 pb-5">
          <p className="text-[15px] text-foreground/70">
            {text({ en: `Created on ${day(entry.createdAt)}. May: `, de: `Erstellt am ${day(entry.createdAt)}. Darf: ` })}
            {entry.scopes.map((scope) => { const right = RIGHTS.find((other) => other.value === scope); return right ? text(right.name) : scope }).join(", ")}.
          </p>
          <label className="flex flex-wrap items-center gap-3 text-[15px]">
            {text({ en: "Expires on", de: "Läuft ab am" })}
            <input type="date" min={today} disabled={busy} value={entry.expiresAt?.slice(0, 10) ?? ""} onChange={(event) => setEnd(event.target.value ? new Date(`${event.target.value}T23:59:59`).toISOString() : null)} className="field w-44" />
            {!entry.expiresAt && <span className="text-foreground/60">{text({ en: "never", de: "nie" })}</span>}
          </label>
          <div className="flex flex-wrap gap-2.5">
            <button type="button" disabled={busy} onClick={() => onChange(entry, "rotate")} className="btn btn-sm btn-line">{text({ en: "Replace with a new key", de: "Durch neuen Schlüssel ersetzen" })}</button>
            {active ? (
              <button type="button" disabled={busy} onClick={() => onChange(entry, "disable", {}, () => onChange(entry, "enable"))} className="btn btn-sm btn-line">{text({ en: "Switch off", de: "Abschalten" })}</button>
            ) : (
              <button type="button" disabled={busy} onClick={() => { if (entry.leakDetected) onChange(entry, "clear_leak"); onChange(entry, "enable") }} className="btn btn-sm btn-line">{text({ en: "Switch on", de: "Einschalten" })}</button>
            )}
            {sure ? (
              <button type="button" disabled={busy} onClick={() => onRemove(entry)} className="btn btn-sm border border-red-400 text-red-300">{text({ en: "Delete for good", de: "Endgültig löschen" })}</button>
            ) : (
              <button type="button" disabled={busy} onClick={() => setSure(true)} className="btn btn-sm btn-line hover:border-red-400 hover:text-red-400">{text({ en: "Delete", de: "Löschen" })}</button>
            )}
          </div>
        </div>
      </details>
    </li>
  )
}
