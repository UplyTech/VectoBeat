"use client"

import { useDeferredValue, useMemo, useState } from "react"
import { Check, ChevronDown, Copy, Search } from "lucide-react"
import { groupCommands, searchCommands, writeCommand, type BotCommand, type CommandParameter } from "@/lib/bot-commands"
import { commandName, optionName } from "@/lib/command-names"
import { useText, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** What may stand behind a command: its choices, or the range of a number. */
function Allowed({ parameter }: { parameter: CommandParameter }) {
  const text = useText()
  if (parameter.choices.length) return <>{parameter.choices.map((choice) => text(choice)).join(", ")}</>
  if (parameter.min !== null && parameter.max !== null) return <>{text({ en: `${parameter.min} to ${parameter.max}`, de: `${parameter.min} bis ${parameter.max}` })}</>
  return null
}

function Details({ command }: { command: BotCommand }) {
  const text = useText()
  const language = useUiLanguage()
  const [first] = command.parameters
  const choice = first?.choices.find((entry) => entry.en === command.example)
  const example = command.example && first ? writeCommand(command, { [first.name]: choice ? text(choice) : command.example }, language) : null
  return (
    <dl className="grid gap-x-6 gap-y-3 pb-3 pt-2 text-base md:grid-cols-[auto_minmax(0,1fr)]">
      {command.parameters.map((parameter) => (
        <div key={parameter.name} className="contents">
          <dt className="font-mono font-semibold">{optionName(parameter.name, language)}{optionName(parameter.name, language) !== parameter.name && <span lang="en" className="block text-sm font-normal text-foreground/60">{parameter.name}</span>}</dt>
          <dd className="text-foreground/75">
            {text(parameter.description)} {!parameter.required && <span className="text-foreground/60">{text({ en: "(optional)", de: "(kann fehlen)" })}</span>}
            <span className="block text-foreground/60">
              <Allowed parameter={parameter} />
            </span>
          </dd>
        </div>
      ))}
      {example && (
        <div className="contents">
          <dt className="font-semibold">{text({ en: "Example", de: "Beispiel" })}</dt>
          <dd className="break-words font-mono text-foreground/75">{example}</dd>
        </div>
      )}
      {command.chatNames.length > 0 && (
        <div className="contents">
          <dt className="font-semibold">{text({ en: "As a chat message", de: "Als Chatnachricht" })}</dt>
          <dd className="font-mono text-foreground/75">{[...new Set([commandName(command.name, language), ...command.chatNames])].map((name) => `!${name}`).join(", ")}</dd>
        </div>
      )}
      {command.needs.length > 0 && (
        <div className="contents">
          <dt className="font-semibold">{text({ en: "You need", de: "Du brauchst" })}</dt>
          <dd className="text-foreground/75">{command.needs.map((right) => text(right)).join(", ")}</dd>
        </div>
      )}
    </dl>
  )
}

/** Search, filter and copy the slash commands. Everything shown here comes from the bot, in its order. */
export function CommandBrowser({ commands }: { commands: BotCommand[] }) {
  const text = useText()
  const language = useUiLanguage()
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const wish = useDeferredValue(query)

  const categories = useMemo(() => groupCommands(commands).map((group) => group.category), [commands])
  const shown = useMemo(() => groupCommands(searchCommands(commands, wish, language)).filter((group) => !category || group.category.en === category), [commands, wish, category, language])

  const copy = async (name: string) => {
    try {
      await navigator.clipboard.writeText(name)
      setCopied(name)
      window.setTimeout(() => setCopied((current) => (current === name ? null : current)), 1600)
    } catch {
      setCopied(null)
    }
  }

  return (
    <div>
      <p role="status" className="sr-only">
        {copied && text({ en: `${copied} copied`, de: `${copied} kopiert` })}
      </p>
      <div className="sticky top-16 z-10 -mx-5 border-b border-border bg-background/92 px-5 py-4 backdrop-blur-lg xl:mx-0 xl:px-0">
        <label className="relative block max-w-xl">
          <span className="sr-only">{text({ en: "Search commands", de: "Befehle durchsuchen" })}</span>
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/60" />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder={text({ en: "What would you like to do?", de: "Was möchtest du tun?" })} className="field pl-11" type="search" />
        </label>
        <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 xl:mx-0 xl:flex-wrap xl:px-0">
          {[null, ...categories].map((name) => (
            <button
              key={name?.en ?? "all"}
              type="button"
              aria-pressed={category === (name?.en ?? null)}
              onClick={() => setCategory(name?.en ?? null)}
              className={cn("min-h-10 shrink-0 rounded-lg border px-3.5 text-base font-medium transition-colors", category === (name?.en ?? null) ? "border-primary bg-primary/12 text-primary" : "border-border text-foreground/70 hover:text-foreground")}
            >
              {name ? text(name) : text({ en: "All", de: "Alle" })}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 && (
        <p className="py-16 text-lg text-foreground/70">
          {commands.length === 0
            ? text({ en: "The bot is not sending its command list right now. Type a slash in Discord to see all commands.", de: "Der Bot liefert gerade keine Befehlsliste. Tippe in Discord einen Schrägstrich, dann siehst du alle Befehle." })
            : text({ en: "No command matches. Try another word.", de: "Kein Befehl passt. Versuch ein anderes Wort." })}
        </p>
      )}

      {shown.map((group) => (
        <section key={group.category.en} className="pt-14">
          <h2 className="text-3xl font-extrabold sm:text-4xl">
            {text(group.category)} <span className="font-sans text-xl font-normal text-foreground/60">{group.commands.length}</span>
          </h2>
          <ul className="mt-5 border-t border-border">
            {group.commands.map((command) => {
              const name = commandName(`/${command.name}`, language)
              const more = command.parameters.length > 0 || command.chatNames.length > 0 || command.needs.length > 0
              return (
                <li key={command.name} className="grid items-start gap-x-6 border-b border-border py-3 md:grid-cols-[290px_minmax(0,1fr)]">
                  <button type="button" onClick={() => void copy(name)} className="group flex min-h-9 items-center gap-2.5 justify-self-start text-left font-mono max-md:mb-1.5 text-[17px] font-semibold text-primary">
                    <span className="min-w-0 break-words">{name}{name !== `/${command.name}` && <span lang="en" className="block text-sm font-normal text-foreground/60">/{command.name}</span>}</span>
                    <span className="sr-only">{text({ en: "Copy", de: "Kopieren" })}</span>
                    {copied === name ? <Check size={16} className="shrink-0 text-emerald-400" /> : <Copy size={15} className="shrink-0 text-foreground/35 transition-colors group-hover:text-foreground" />}
                  </button>
                  {more ? (
                    <details className="group/more min-w-0">
                      <summary className="flex min-h-9 cursor-pointer list-none items-center justify-between gap-4 text-foreground/75 hover:text-foreground [&::-webkit-details-marker]:hidden">
                        {text(command.description)}
                        <ChevronDown size={18} className="shrink-0 text-foreground/60 transition-transform group-open/more:rotate-180" />
                      </summary>
                      <Details command={command} />
                    </details>
                  ) : (
                    <p className="flex min-h-9 items-center text-foreground/75">{text(command.description)}</p>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
