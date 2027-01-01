"use client"

/** What can be typed. */
import type { Dispatch, SetStateAction } from "react"
import { Terminal } from "lucide-react"
import { PANEL_COMMANDS, parseCommand } from "../command-line"
import { commandName } from "@/lib/command-names"
import type { Hit } from "./hits"

export const commandHits = ({ query, language, text, leave, onSelect, act, added, setQuery, focus }: {
  query: string
  language: "en" | "de" | "fr" | "es" | "it" | "nl" | "pl" | "pt" | "tr"
  text: <T>(value: import("@/lib/i18n/translate").Words<T>) => T
  leave: (action: () => void) => () => void
  onSelect: (_view: string) => void
  act: import("../player-context").Act
  added: { done: (answer: { added: number, title?: string }) => string }
  setQuery: Dispatch<SetStateAction<string>>
  focus: () => void
}) => {
  const line = query.trim()
  const command = parseCommand(line, language)
  const typed = line.slice(1).split(/\s/)[0].toLowerCase()
  const picture = <Terminal size={20} />
  const hits: Hit[] = command
    ? [{ id: "run", name: line, note: text({ en: "Enter carries it out", de: "Enter führt ihn aus" }), picture, run: leave(() => ("view" in command ? onSelect(command.view) : void act(command.action, command.data, command.action === "play" ? added : { done: text({ en: `${line} is done`, de: `${line} ist erledigt` }) }))) }]
    : PANEL_COMMANDS.filter((name) => name.startsWith(typed) || commandName(`/${name}`, language).startsWith(`/${typed}`)).map((name) => ({
        id: name,
        name: commandName(`/${name}`, language),
        note: name === "play" ? text({ en: "with a title or a link", de: "mit einem Titel oder Link" }) : name === "volume" ? text({ en: "with a number from 0 to 200", de: "mit einer Zahl von 0 bis 200" }) : name === "loop" ? "off, track, queue" : undefined,
        picture,
        run: () => {
          setQuery(`${commandName(`/${name}`, language)}${["play", "volume", "loop"].includes(name) ? " " : ""}`)
          focus()
        },
      }))

  return hits
}
