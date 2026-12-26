"use client"

import { useDeferredValue, useMemo, useState } from "react"
import { Check, Copy, Search } from "lucide-react"
import { T } from "@/components/site/t"
import type { BotCommandGroup } from "@/lib/commands"
import { translate } from "@/lib/i18n/translate"
import { useText, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const ORDER = ["Music", "Queue", "DJ", "Voice", "Settings", "Utility"]
const rank = (category: string) => {
  const index = ORDER.findIndex((name) => category.startsWith(name))
  return index < 0 ? ORDER.length : index
}

/** Search, filter and copy the slash commands. What people need first comes first. */
export function CommandBrowser({ groups: unsorted }: { groups: BotCommandGroup[] }) {
  const groups = useMemo(() => [...unsorted].sort((a, b) => rank(a.category) - rank(b.category)), [unsorted])
  const text = useText()
  const language = useUiLanguage()
  const [query, setQuery] = useState("")
  const [category, setCategory] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const needle = useDeferredValue(query.trim().toLowerCase().replace(/^\//, ""))

  const shown = useMemo(
    () =>
      groups
        .filter((group) => !category || group.category === category)
        .map((group) => ({
          ...group,
          commands: group.commands.filter(
            (command) => !needle || `${command.name} ${command.description ?? ""} ${translate(command.description ?? "", language)}`.toLowerCase().includes(needle),
          ),
        }))
        .filter((group) => group.commands.length > 0),
    [groups, category, needle, language],
  )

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
          {[null, ...groups.map((group) => group.category)].map((name) => (
            <button
              key={name ?? "all"}
              type="button"
              aria-pressed={category === name}
              onClick={() => setCategory(name)}
              className={cn("min-h-10 shrink-0 rounded-lg border px-3.5 text-[15px] font-medium transition-colors", category === name ? "border-primary bg-primary/12 text-primary" : "border-border text-foreground/70 hover:text-foreground")}
            >
              {name === null ? text({ en: "All", de: "Alle" }) : <T>{name}</T>}
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 && (
        <p className="py-16 text-lg text-foreground/70">
          {groups.length === 0
            ? text({ en: "The bot is not sending its command list right now. Type a slash in Discord to see all commands.", de: "Der Bot liefert gerade keine Befehlsliste. Tippe in Discord einen Schrägstrich, dann siehst du alle Befehle." })
            : text({ en: "No command matches. Try another word.", de: "Kein Befehl passt. Versuch ein anderes Wort." })}
        </p>
      )}

      {shown.map((group) => (
        <section key={group.category} className="pt-14">
          <h2 className="text-3xl font-extrabold sm:text-4xl">
            <T>{group.category}</T> <span className="font-sans text-xl font-normal text-foreground/60">{group.commands.length}</span>
          </h2>
          <ul className="mt-5 border-t border-border">
            {group.commands.map((command) => {
              const name = `/${command.name.replace(/^\/+/, "")}`
              return (
                <li key={command.name} className="grid items-center gap-x-6 gap-y-1 border-b border-border py-3.5 md:grid-cols-[290px_minmax(0,1fr)]">
                  <button type="button" onClick={() => void copy(name)} className="group flex min-h-9 items-center gap-2.5 justify-self-start text-left font-mono text-[17px] font-semibold text-primary" aria-label={text({ en: `Copy ${name}`, de: `${name} kopieren` })}>
                    <span className="break-all">{name}</span>
                    {copied === name ? <Check size={16} className="shrink-0 text-emerald-400" /> : <Copy size={15} className="shrink-0 text-foreground/35 transition-colors group-hover:text-foreground" />}
                  </button>
                  <p className="text-foreground/75">
                    <T>{command.description || "No description available."}</T>
                  </p>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}
