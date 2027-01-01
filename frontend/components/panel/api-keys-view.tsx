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
import { useText } from "@/lib/ui-language"
import { FAILED, PATH, LIMIT, type Key, type Problem } from "./api-keys/key"
import { KeyRow } from "./api-keys/key-row"
import { NewKeyForm } from "./api-keys/new-key-form"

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
            <code className="mt-4 block select-all break-all font-mono text-base text-emerald-300">{secret.value}</code>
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
          <NewKeyForm {...{ create, field, name, setName, rights, setRights, busy, setCreating }} />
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
