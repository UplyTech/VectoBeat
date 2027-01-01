"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { FileDown } from "lucide-react"
import { Choice } from "./feature-settings"
import { eventWords, foldRepeats, type LogEvent, type LogKind } from "./security-log"
import { Empty, ViewHeader } from "./ui"
import { saveFile, usePanelRequest } from "./use-panel-request"
import { useLocale, useText, useTr } from "@/lib/ui-language"
import { PAGE, KINDS } from "./security/kinds"
import { LogLine } from "./security/log-line"

/** Who changed what. One sentence per event, grouped by day. */
export function SecurityView({ guildId }: { guildId: string }) {
  const text = useText()
  const tr = useTr()
  const locale = useLocale()
  const ask = usePanelRequest()
  const [events, setEvents] = useState<LogEvent[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [kind, setKind] = useState<LogKind | "all">("all")
  const [search, setSearch] = useState("")
  const [shown, setShown] = useState(PAGE)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      const data = { guildId, limit: 300 }
      const [changes, access] = await Promise.all([ask<{ events: any[] }>("/api/control-panel/security/audit", { data }), ask<{ logs: any[] }>("/api/control-panel/security/access", { data })])
      const nobody = (name: unknown) => (name && name !== "api" && name !== "expiration" && name !== "system" ? String(name) : null)
      setEvents(
        [
          // Uses of a key are in both lists.
          ...changes.events.filter((entry) => entry.source !== "used").map((entry): LogEvent => ({ id: entry.id, kind: entry.type === "api" ? "keys" : entry.source === "settings_changed" ? "settings" : "bot", action: entry.source, actor: nobody(entry.actorName), createdAt: entry.createdAt, metadata: entry.metadata })),
          ...access.logs.map((entry): LogEvent => ({ id: entry.id, kind: entry.type === "panel_login" ? "logins" : "keys", action: entry.type === "panel_login" ? "panel_login" : "used", actor: entry.type === "panel_login" ? nobody(entry.actorName) : null, createdAt: entry.createdAt, metadata: { tokenLabel: entry.type === "panel_login" ? undefined : (entry.tokenLabel ?? /^Token (.+) used$/.exec(entry.description ?? "")?.[1]), ip: entry.ipAddress, place: entry.location, device: entry.userAgent, address: entry.type === "panel_login" ? undefined : entry.source } })),
        ].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)),
      )
    } catch {
      setFailed(true)
    }
  }, [ask, guildId])
  useEffect(() => void load(), [load])

  const lines = useMemo(() => {
    const needle = search.trim().toLowerCase()
    return foldRepeats((events ?? []).filter((event) => (kind === "all" || event.kind === kind) && (!needle || `${event.actor ?? ""} ${eventWords(event, text, tr)}`.toLowerCase().includes(needle))))
  }, [events, kind, search, text, tr])
  const days = useMemo(() => {
    const groups = new Map<string, typeof lines>()
    for (const line of lines.slice(0, shown)) {
      const day = new Date(line.createdAt).toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long" })
      groups.set(day, [...(groups.get(day) ?? []), line])
    }
    return [...groups]
  }, [lines, shown, locale])

  const download = async (format: "csv" | "jsonl") => {
    try {
      saveFile(await ask<Blob>("/api/control-panel/security/audit", { data: { guildId, format, download: 1, limit: 500 } }), `vectobeat-log-${new Date().toISOString().slice(0, 10)}.${format}`)
    } catch {
      setFailed(true)
    }
  }

  return (
    <>
      <ViewHeader
        title={text({ en: "Security log", de: "Sicherheitsprotokoll" })}
        intro={text({ en: "Who changed what, and when.", de: "Wer was geändert hat, und wann." })}
        actions={
          <>
            <button type="button" onClick={() => void download("csv")} className="btn btn-line">
              <FileDown size={17} /> {text({ en: "As a table (CSV)", de: "Als Tabelle (CSV)" })}
            </button>
            <button type="button" onClick={() => void download("jsonl")} className="btn btn-quiet">
              {text({ en: "For programs (JSONL)", de: "Für Programme (JSONL)" })}
            </button>
          </>
        }
      />
      <div className="mb-6 grid gap-4">
        <div role="group" aria-label={text({ en: "Show", de: "Anzeigen" })} className="flex flex-wrap gap-2">
          {KINDS.map((entry) => (
            <Choice key={entry.id} on={kind === entry.id} onClick={() => (setKind(entry.id), setShown(PAGE))}>
              {text(entry.label)}
            </Choice>
          ))}
        </div>
        <input type="search" value={search} onChange={(event) => (setSearch(event.target.value), setShown(PAGE))} placeholder={text({ en: "Search person, key or setting", de: "Person, Schlüssel oder Einstellung suchen" })} aria-label={text({ en: "Search the log", de: "Protokoll durchsuchen" })} className="field max-w-md" />
      </div>
      {failed && (
        <p role="alert" className="mb-5 flex flex-wrap items-center gap-3 text-amber-300">
          {text({ en: "The log could not be loaded.", de: "Das Protokoll ließ sich nicht laden." })}
          <button type="button" onClick={() => void load()} className="btn btn-sm btn-line">{text({ en: "Try again", de: "Noch einmal versuchen" })}</button>
        </p>
      )}
      {!events && !failed && <p role="status" className="text-foreground/60">{text({ en: "Loading the log …", de: "Protokoll wird geladen …" })}</p>}
      {events && lines.length === 0 && <Empty title={search || kind !== "all" ? text({ en: "Nothing found", de: "Nichts gefunden" }) : text({ en: "Nothing happened yet", de: "Noch nichts passiert" })} mood={search || kind !== "all" ? "search" : "sleep"}>{search || kind !== "all" ? text({ en: "Nothing matches. Choose all entries or search for something else.", de: "Dazu passt nichts. Nimm alle Einträge oder such nach etwas anderem." }) : text({ en: "Boring is good here. Changes appear by themselves.", de: "Langweilig ist hier gut. Änderungen erscheinen von selbst." })}</Empty>}
      {days.map(([day, list]) => (
        <section key={day} className="mb-8">
          <h2 className="mb-2 font-sans text-lg font-semibold tracking-normal text-foreground/70">{day}</h2>
          <ul className="border-t border-border">
            {list.map((line) => <LogLine key={line.id} line={line} />)}
          </ul>
        </section>
      ))}
      {lines.length > shown && (
        <button type="button" onClick={() => setShown(shown + PAGE)} className="btn btn-line">
          {text({ en: "Load more", de: "Mehr laden" })}
        </button>
      )}
    </>
  )
}
