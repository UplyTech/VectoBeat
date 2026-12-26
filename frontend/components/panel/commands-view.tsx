"use client"

import { useEffect, useMemo, useState } from "react"
import { Check, Copy } from "lucide-react"
import { Block, ViewHeader } from "./ui"
import { BotMessage } from "@/components/site/bot-message"
import { QueueList } from "@/components/site/queue-list"
import { T } from "@/components/site/t"
import { apiClient } from "@/lib/api-client"
import type { BotCommandGroup } from "@/lib/commands"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** Used most, with an example of what comes after them. */
const POPULAR = ["play", "queue", "skip", "volume", "nowplaying", "playlist save"]
const EXAMPLES: Record<string, { en: string; de: string }> = {
  play: { en: "Rooftop Static", de: "Rooftop Static" },
  volume: { en: "60", de: "60" },
  "dj add-role": { en: "Crew", de: "Crew" },
  "playlist save": { en: "friday", de: "freitag" },
}

/** Commands with an answer worth showing. The rest get their description. */
const FIRST = ["play", "queue", "nowplaying", "volume", "skip", "dj add-role", "playlist save"]

export function CommandsView({ accent }: { accent: string }) {
  const text = useText()
  const [groups, setGroups] = useState<BotCommandGroup[]>([])
  const [name, setName] = useState("play")
  const [argument, setArgument] = useState("Rooftop Static")
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    apiClient<{ groups?: BotCommandGroup[]; commands?: BotCommandGroup[] }>("/api/commands")
      .then((data) => setGroups(Array.isArray(data) ? data : (data.groups ?? data.commands ?? [])))
      .catch(() => undefined)
  }, [])

  const commands = useMemo(() => {
    const all = groups.flatMap((group) => group.commands ?? []).map((command) => ({ ...command, name: command.name.replace(/^\/+/, "") }))
    const known = all.length > 0 ? all : FIRST.map((entry) => ({ name: entry, description: "" }))
    const rank = (entry: string) => (FIRST.includes(entry) ? FIRST.indexOf(entry) : FIRST.length)
    return [...known].sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name))
  }, [groups])
  const pick = (next: string) => {
    setName(next)
    setArgument(EXAMPLES[next] ? text(EXAMPLES[next]) : "")
  }
  const command = commands.find((entry) => entry.name === name)
  const full = `/${name}${argument.trim() ? ` ${argument.trim()}` : ""}`

  const answers: Record<string, { title: string; body?: React.ReactNode; buttons?: string[] }> = {
    play: { title: argument || "Rooftop Static", body: text({ en: "Playing now in Living room", de: "Läuft jetzt in Wohnzimmer" }), buttons: [text({ en: "Pause", de: "Pause" }), text({ en: "Skip", de: "Überspringen" })] },
    nowplaying: { title: "Rooftop Static", body: "1:23 / 2:54" },
    queue: { title: text({ en: "Queue", de: "Warteschlange" }), body: <QueueList /> },
    volume: { title: text({ en: `Volume: ${argument || 100}%`, de: `Lautstärke: ${argument || 100} %` }) },
    skip: { title: text({ en: "Skipped", de: "Übersprungen" }), body: text({ en: "Next: Low Tide", de: "Als Nächstes: Low Tide" }) },
    "dj add-role": { title: text({ en: `${argument || "Crew"} may now skip, stop and sort.`, de: `${argument || "Crew"} darf jetzt überspringen, stoppen und sortieren.` }) },
    "playlist save": { title: text({ en: `“${argument || "friday"}” saved`, de: `„${argument || "freitag"}“ gespeichert` }), body: text({ en: "4 songs", de: "4 Songs" }) },
  }
  const answer = answers[name] ?? { title: full, body: <T>{command?.description ?? ""}</T> }

  return (
    <>
      <ViewHeader title={text({ en: "Commands", de: "Befehle" })} intro={text({ en: "Put a command together and see how the answer looks on your server. Nothing is sent.", de: "Setz einen Befehl zusammen und sieh, wie die Antwort auf deinem Server aussieht. Es wird nichts abgeschickt." })} />
      <div role="group" aria-label={text({ en: "Used most", de: "Am häufigsten gebraucht" })} className="mb-5 flex flex-wrap gap-2.5">
        {POPULAR.map((entry) => (
          <button key={entry} type="button" aria-pressed={entry === name} onClick={() => pick(entry)} className={cn("min-h-12 rounded-xl border px-5 font-mono text-lg transition-colors", entry === name ? "border-primary bg-primary/15 text-primary" : "border-border bg-card hover:border-primary")}>
            /{entry}
          </button>
        ))}
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Block>
          <div className="grid gap-4">
            <label className="grid gap-1.5 font-medium">
              {text({ en: "Command", de: "Befehl" })}
              <select
                value={name}
                onChange={(event) => pick(event.target.value)}
                className="field font-mono"
              >
                {commands.map((entry) => (
                  <option key={entry.name} value={entry.name}>
                    /{entry.name}
                  </option>
                ))}
              </select>
              {command?.description && (
                <span className="font-normal text-foreground/65">
                  <T>{command.description}</T>
                </span>
              )}
            </label>
            <label className="grid gap-1.5 font-medium">
              {text({ en: "What comes after it", de: "Was dahintersteht" })}
              <input value={argument} onChange={(event) => setArgument(event.target.value)} className="field" />
            </label>
            <div className="relative flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background px-4 py-3">
              <span role="status" className="sr-only">{copied && text({ en: "Copied", de: "Kopiert" })}</span>
              <code className="min-w-0 break-all font-mono text-lg text-primary">{full}</code>
              <button
                type="button"
                onClick={() =>
                  void navigator.clipboard.writeText(full).then(() => {
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 1600)
                  })
                }
                className="btn btn-sm btn-line"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? text({ en: "Copied", de: "Kopiert" }) : text({ en: "Copy", de: "Kopieren" })}
              </button>
            </div>
          </div>
        </Block>
        <BotMessage command={full} title={answer.title} tint={accent} buttons={answer.buttons}>
          {answer.body}
        </BotMessage>
      </div>
    </>
  )
}
