"use client"

import { useState } from "react"
import { may, AREAS, type TeamArea } from "@/lib/team/roles"
import type { LogEntry } from "@/lib/team/log"
import { useText } from "@/lib/ui-language"
import { ACTION_WORDS } from "../action-words"
import { AREA_INFO } from "../areas"
import { Ago, AreaHeader, Choices, Pages, SearchField, State, useTeamData } from "../parts"

type BotEvent = { id: string; type: string; name: string | null; success: boolean | null; createdAt: string }

export function LogsTool() {
  const text = useText()
  const [who, setWho] = useState<"team" | "bot">("team")
  return (
    <>
      <AreaHeader area="logs" actions={who === "bot" && <a href="/api/admin/logs?limit=1000&download=1" className="btn btn-line">{text({ en: "Download", de: "Herunterladen" })}</a>} />
      <Choices label={text({ en: "Whose log", de: "Wessen Protokoll" })} value={who} onChange={setWho} options={[{ value: "team", label: text({ en: "Team", de: "Team" }) }, { value: "bot", label: text({ en: "Bot", de: "Bot" }) }]} />
      <div className="mt-6">{who === "team" ? <TeamLog /> : <BotLog />}</div>
    </>
  )
}

function TeamLog() {
  const text = useText()
  const [area, setArea] = useState("")
  const [page, setPage] = useState(0)
  const { data, failed, reload } = useTeamData<{ entries: LogEntry[]; more: boolean }>("/api/team/log", { area, page })
  return (
    <>
      <label className="mb-4 grid max-w-xs gap-1.5">{text({ en: "Area", de: "Bereich" })}
        <select value={area} onChange={(event) => { setArea(event.target.value); setPage(0) }} className="field">
          <option value="">{text({ en: "All areas", de: "Alle Bereiche" })}</option>
          {AREAS.filter((id) => may("admin", id, "change")).map((id) => <option key={id} value={id}>{text(AREA_INFO[id].label)}</option>)}
        </select>
      </label>
      <State data={data} failed={failed} onRetry={reload}>
        {data?.entries.length === 0 && <p className="text-foreground/65">{text({ en: "Nothing yet.", de: "Noch nichts." })}</p>}
        <ul>
          {data?.entries.map((entry) => (
            <li key={entry.id} className="grid gap-x-6 border-t border-border/70 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
              <span className="min-w-0 break-words">
                <span className="font-semibold">{entry.who}</span> {text(ACTION_WORDS[entry.action] ?? { en: entry.action, de: entry.action })}
                {entry.ok === false && <span className="text-amber-300">, {text({ en: "it did not work", de: "es hat nicht geklappt" })}</span>}
                {(entry.target || entry.details) && <span className="block text-foreground/50">{[text(AREA_INFO[entry.area as TeamArea]?.label ?? { en: entry.area, de: entry.area }), entry.target, ...Object.values(entry.details ?? {}).map(String)].filter(Boolean).join(", ")}</span>}
              </span>
              <Ago at={entry.at} className="text-foreground/60" />
            </li>
          ))}
        </ul>
        {data && <Pages page={page} pages={data.more ? page + 2 : page + 1} onChange={setPage} />}
      </State>
    </>
  )
}

function BotLog() {
  const text = useText()
  const [q, setQ] = useState("")
  const { data, failed, reload } = useTeamData<{ events: BotEvent[] }>("/api/admin/logs", { limit: 300 })
  const found = data?.events.filter((event) => `${event.type} ${event.name ?? ""}`.toLowerCase().includes(q.trim().toLowerCase())) ?? []
  return (
    <State data={data} failed={failed} onRetry={reload}>
      <SearchField label={text({ en: "Search", de: "Suchen" })} value={q} onChange={setQ} />
      {found.length === 0 && <p className="mt-5 text-foreground/65">{text({ en: "Nothing here.", de: "Hier ist nichts." })}</p>}
      <ul className="mt-4">
        {found.slice(0, 150).map((event) => (
          <li key={event.id} className="grid gap-x-6 border-t border-border/70 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto]">
            <span className="min-w-0 break-words">{event.name ?? event.type}{event.success === false && <span className="text-amber-300">, {text({ en: "failed", de: "fehlgeschlagen" })}</span>}<span className="block text-foreground/50">{event.type}</span></span>
            <Ago at={event.createdAt} className="text-foreground/60" />
          </li>
        ))}
      </ul>
    </State>
  )
}
