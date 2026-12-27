"use client"

import { useState } from "react"
import type { PanelServer } from "./server-switch"
import { Choice } from "./feature-settings"
import { settingName, settingValue } from "./setting-words"
import { Block, ViewHeader } from "./ui"
import { useUndo } from "./undo"
import { usePanelRequest } from "./use-panel-request"
import type { CopiedServer, CopyPart } from "@/lib/settings-copy"
import { useText, useTr } from "@/lib/ui-language"

const PARTS: Array<{ id: CopyPart; label: { en: string; de: string } }> = [
  { id: "sound", label: { en: "Sound and queue", de: "Klang und Warteschlange" } },
  { id: "rights", label: { en: "Who may do what", de: "Wer was darf" } },
  { id: "look", label: { en: "Name and look", de: "Name und Aussehen" } },
  { id: "automation", label: { en: "Automation", de: "Automatisierung" } },
  { id: "team", label: { en: "Team", de: "Team" } },
]

/** Takes over settings of this server on others. Shows first what would change. */
export function CopyView({ server, others }: { server: PanelServer; others: PanelServer[] }) {
  const text = useText()
  const tr = useTr()
  const ask = usePanelRequest()
  const { say } = useUndo()
  const [parts, setParts] = useState<CopyPart[]>(["sound", "rights"])
  const [to, setTo] = useState<string[]>(others.map((entry) => entry.id))
  const [preview, setPreview] = useState<CopiedServer[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const toggle = <V,>(list: V[], value: V) => (list.includes(value) ? list.filter((entry) => entry !== value) : [...list, value])
  const valueOf = (key: string, value: unknown) => settingValue(key, value, text, tr)
  const nameOf = (id: string) => others.find((entry) => entry.id === id)?.name ?? id

  const send = async (look: boolean) => {
    setBusy(true)
    setFailed(false)
    try {
      return (await ask<{ servers: CopiedServer[] }>("/api/control-panel/copy-settings", { method: "POST", data: { from: server.id, to, parts, preview: look } })).servers
    } catch {
      setFailed(true)
      return null
    } finally {
      setBusy(false)
    }
  }
  const apply = async () => {
    const done = await send(false)
    if (!done) return
    setPreview(null)
    const changed = done.filter((entry) => Object.keys(entry.before ?? {}).length)
    const people = done.reduce((sum, entry) => sum + entry.team, 0)
    say(
      done.length === 1 ? text({ en: "Copied to 1 server.", de: "Auf 1 Server übertragen." }) : text({ en: `Copied to ${done.length} servers.`, de: `Auf ${done.length} Server übertragen.` }),
      // The way back is for settings. People stay in the team until somebody removes them.
      changed.length && !people ? () => Promise.all(changed.map((entry) => ask("/api/control-panel/server-settings", { method: "PUT", data: { guildId: entry.id, settings: entry.before } }))) : undefined,
    )
  }
  const real = (preview ?? []).some((entry) => entry.team || entry.changes.some((change) => JSON.stringify(change.from) !== JSON.stringify(change.to)))

  return (
    <>
      <ViewHeader title={text({ en: "Use on other servers", de: "Auf andere Server übertragen" })} intro={text({ en: `Take over the settings of ${server.name}. Nothing changes before you confirm.`, de: `Übernimm die Einstellungen von ${server.name}. Es ändert sich nichts, bevor du zustimmst.` })} />
      <div className="space-y-5">
        <Block>
          <fieldset>
            <legend className="mb-3 font-semibold">{text({ en: "What?", de: "Was?" })}</legend>
            <div className="flex flex-wrap gap-2">
              {PARTS.map((part) => (
                <Choice key={part.id} on={parts.includes(part.id)} onClick={() => (setParts(toggle(parts, part.id)), setPreview(null))}>
                  {text(part.label)}
                </Choice>
              ))}
            </div>
            {parts.includes("team") && <p className="mt-3 text-[15px] text-foreground/65">{text({ en: "The people of this team are added to the other servers. Nobody is removed there.", de: "Die Leute aus diesem Team kommen auf den anderen Servern dazu. Niemand wird dort entfernt." })}</p>}
          </fieldset>
          <fieldset className="mt-6">
            <legend className="mb-3 font-semibold">{text({ en: "Where?", de: "Wohin?" })}</legend>
            <div className="flex flex-wrap gap-2">
              {others.map((entry) => (
                <Choice key={entry.id} on={to.includes(entry.id)} onClick={() => (setTo(toggle(to, entry.id)), setPreview(null))}>
                  {entry.name}
                </Choice>
              ))}
            </div>
          </fieldset>
          {!preview && (
            <button type="button" disabled={busy || !parts.length || !to.length} onClick={() => void send(true).then(setPreview)} className="btn btn-flow mt-6 disabled:opacity-55">
              {text({ en: "Show what changes", de: "Zeigen, was sich ändert" })}
            </button>
          )}
          {failed && <p role="alert" className="mt-4 text-amber-300">{text({ en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." })}</p>}
        </Block>
        {preview && (
          <Block title={text({ en: "This changes", de: "Das ändert sich" })}>
            {preview.map((entry) => (
              <section key={entry.id} className="mb-6 last:mb-0">
                <h3 className="mb-1 text-lg font-bold">{nameOf(entry.id)}</h3>
                {!entry.changes.length && !entry.team && <p className="text-foreground/65">{text({ en: "Nothing, it is already the same.", de: "Nichts, dort ist es schon genauso." })}</p>}
                <ul>
                  {entry.changes.map((change) => (
                    <li key={change.key} className="flex flex-wrap justify-between gap-x-6 border-b border-border/70 py-2.5 last:border-0">
                      <span className="font-medium">{settingName(change.key, tr)}</span>
                      <span className="text-foreground/75">
                        {JSON.stringify(change.from) === JSON.stringify(change.to)
                          ? text({ en: `stays at “${valueOf(change.key, change.to)}”, the plan allows no more`, de: `bleibt „${valueOf(change.key, change.to)}“, mehr erlaubt der Plan nicht` })
                          : text({ en: `“${valueOf(change.key, change.from)}” becomes “${valueOf(change.key, change.to)}”`, de: `aus „${valueOf(change.key, change.from)}“ wird „${valueOf(change.key, change.to)}“` }) + (change.limited ? text({ en: ", the plan allows no more", de: ", mehr erlaubt der Plan nicht" }) : "")}
                      </span>
                    </li>
                  ))}
                  {entry.team > 0 && <li className="py-2.5 font-medium">{entry.team === 1 ? text({ en: "1 person joins the team", de: "1 Person kommt ins Team" }) : text({ en: `${entry.team} people join the team`, de: `${entry.team} Personen kommen ins Team` })}</li>}
                </ul>
              </section>
            ))}
            <div className="mt-6 flex flex-wrap gap-2.5">
              <button type="button" disabled={busy || !real} onClick={() => void apply()} className="btn btn-flow disabled:opacity-55">{text({ en: "Copy now", de: "Jetzt übertragen" })}</button>
              <button type="button" onClick={() => setPreview(null)} className="btn btn-quiet">{text({ en: "Cancel", de: "Abbrechen" })}</button>
            </div>
          </Block>
        )}
      </div>
    </>
  )
}
