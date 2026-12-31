"use client"

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import { Check, Copy } from "lucide-react"
import { Block, ViewHeader } from "./ui"
import { BotMessage } from "@/components/site/bot-message"
import { QueueList } from "@/components/site/queue-list"
import { apiClient } from "@/lib/api-client"
import { commandPicker, groupCommands, writeCommand, type BotCommand, type CommandParameter } from "@/lib/bot-commands"
import { commandName, optionName } from "@/lib/command-names"
import { useText, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Values = Record<string, string>

/** The field that fits what the bot expects: a choice, a switch, a number or text. */
function ParameterField({ parameter, value, onChange }: { parameter: CommandParameter; value: string; onChange: (value: string) => void }) {
  const text = useText()
  const name = optionName(parameter.name, useUiLanguage())
  const choices = parameter.type === "boolean" ? [{ en: "Yes", de: "Ja" }, { en: "No", de: "Nein" }] : parameter.choices
  const isNumber = parameter.type === "integer" || parameter.type === "number"
  return (
    <label className="grid gap-1.5 font-medium">
      <span>
        <code className="font-mono">{name}</code>{name !== parameter.name && <code lang="en" className="ml-2 font-mono text-sm font-normal text-foreground/60">{parameter.name}</code>}
        {!parameter.required && <span className="font-normal text-foreground/60"> {text({ en: "(optional)", de: "(kann fehlen)" })}</span>}
      </span>
      {text(parameter.description) && <span className="font-normal text-foreground/65">{text(parameter.description)}</span>}
      {choices.length > 0 ? (
        <select value={value} onChange={(event) => onChange(event.target.value)} className="field">
          <option value="">{text({ en: "Choose", de: "Auswählen" })}</option>
          {choices.map((choice) => (
            <option key={choice.en} value={text(choice)}>
              {text(choice)}
            </option>
          ))}
        </select>
      ) : (
        <input value={value} type={isNumber ? "number" : "text"} min={parameter.min ?? undefined} max={parameter.max ?? undefined} onChange={(event) => onChange(event.target.value)} className="field" />
      )}
    </label>
  )
}

/** Put a command together. List, order, fields and examples come from the running bot. */
export function CommandsView({ accent }: { accent: string }) {
  const text = useText()
  const language = useUiLanguage()
  const [commands, setCommands] = useState<BotCommand[] | null>(null)
  const [name, setName] = useState<string | null>(null)
  const [values, setValues] = useState<Values>({})
  const [copied, setCopied] = useState(false)

  const load = useCallback(() => {
    apiClient<{ commands: BotCommand[] }>("/api/commands")
      .then((data) => setCommands(data.commands))
      .catch(() => setCommands((current) => current ?? []))
  }, [])
  useEffect(() => {
    load()
    const refresh = () => document.visibilityState === "visible" && load()
    document.addEventListener("visibilitychange", refresh)
    return () => document.removeEventListener("visibilitychange", refresh)
  }, [load])

  const topics = useMemo(() => commandPicker(commands ?? []), [commands])
  const groups = useMemo(() => groupCommands(commands ?? []), [commands])
  // A command that the bot no longer has falls back to the first one.
  const command = commands?.find((entry) => entry.name === name) ?? topics[0]?.commands[0] ?? commands?.[0]

  const exampleOf = useCallback(
    (entry: BotCommand): Values => {
      const [first] = entry.parameters
      if (!first || !entry.example) return {}
      const choice = first.choices.find((item) => item.en === entry.example)
      return { [first.name]: choice ? text(choice) : entry.example }
    },
    [text],
  )
  const pick = (entry: BotCommand) => {
    setName(entry.name)
    setValues(exampleOf(entry))
  }

  const header = <ViewHeader title={text({ en: "Commands", de: "Befehle" })} intro={text({ en: "Put a command together and see how the answer looks on your server. Nothing is sent.", de: "Setz einen Befehl zusammen und sieh, wie die Antwort auf deinem Server aussieht. Es wird nichts abgeschickt." })} />
  if (!command)
    return (
      <>
        {header}
        <p role="status" className="text-lg text-foreground/70">
          {commands ? text({ en: "The bot is not sending its command list right now. Type a slash in Discord to see all commands.", de: "Der Bot liefert gerade keine Befehlsliste. Tippe in Discord einen Schrägstrich, dann siehst du alle Befehle." }) : text({ en: "Asking the bot for its commands.", de: "Die Befehle kommen gerade vom Bot." })}
        </p>
      </>
    )

  const filled = name ? values : exampleOf(command)
  const full = writeCommand(command, filled, language)
  const said = filled[command.parameters[0]?.name ?? ""]?.trim()
  // Answers worth a picture. Every other command shows what it does.
  const pictures: Record<string, { title: string; body?: ReactNode; buttons?: string[] }> = {
    play: { title: said || "Rooftop Static", body: text({ en: "Playing now in Living room", de: "Läuft jetzt in Wohnzimmer" }), buttons: [text({ en: "Pause", de: "Pause" }), text({ en: "Skip", de: "Überspringen" })] },
    nowplaying: { title: "Rooftop Static", body: "1:23 / 2:54" },
    queue: { title: text({ en: "Queue", de: "Warteschlange" }), body: <QueueList /> },
    volume: { title: text({ en: `Volume: ${said || 100}%`, de: `Lautstärke: ${said || 100} %` }) },
  }
  const answer = pictures[command.name] ?? { title: commandName(`/${command.name}`, language), body: text(command.description) }

  return (
    <>
      {header}
      <div className="mb-6 grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-2 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-start sm:gap-y-4">
        {topics.map((topic) => (
          <div key={topic.name.en} role="group" aria-label={text(topic.name)} className="contents">
            <p className="font-semibold sm:pt-2.5">{text(topic.name)}</p>
            <div className="-mx-3 mb-2 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:mb-0 sm:flex-wrap sm:px-0">
              {topic.commands.map((entry) => (
                <button key={entry.name} type="button" aria-pressed={entry === command} onClick={() => pick(entry)} className={cn("min-h-11 shrink-0 rounded-lg border px-3.5 font-mono transition-colors", entry === command ? "border-primary bg-primary/15 text-primary" : "border-border hover:border-primary")}>
                  {commandName(`/${entry.name}`, language)}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="grid items-start gap-5 lg:grid-cols-2">
        <Block>
          <div className="grid gap-4">
            <label className="grid gap-1.5 font-medium">
              {text({ en: "Command", de: "Befehl" })}
              <select
                value={command.name}
                onChange={(event) => {
                  const next = commands?.find((entry) => entry.name === event.target.value)
                  if (next) pick(next)
                }}
                className="field font-mono"
              >
                {groups.map((group) => (
                  <optgroup key={group.category.en} label={text(group.category)}>
                    {group.commands.map((entry) => (
                      <option key={entry.name} value={entry.name}>
                        {commandName(`/${entry.name}`, language)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <span className="font-normal text-foreground/65">{text(command.description)}{language !== "en" && commandName(command.name, language) !== command.name && <> {text({ en: "In English:", de: "Auf Englisch:" })} <span lang="en">/{command.name}</span></>}</span>
            </label>
            {command.parameters.map((parameter) => (
              <ParameterField key={`${command.name} ${parameter.name}`} parameter={parameter} value={filled[parameter.name] ?? ""} onChange={(value) => { setName(command.name); setValues({ ...filled, [parameter.name]: value }) }} />
            ))}
            {command.needs.length > 0 && <p className="text-foreground/65">{text({ en: "Needs the right:", de: "Braucht das Recht:" })} {command.needs.map((right) => text(right)).join(", ")}</p>}
            <div className="relative flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-background px-4 py-3">
              <span role="status" className="sr-only">{copied && text({ en: "Copied", de: "Kopiert" })}</span>
              <code className="min-w-0 break-words font-mono text-lg text-primary">{full}</code>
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
