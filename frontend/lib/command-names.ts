/**
 * Names of the commands in every language, as Discord shows them. The list comes from the
 * bot (`python -m src.utils.translation_checks sources`), accepted translations lie over it.
 *
 *   commandName("/playlist save", "de")      -> "/playlist speichern"
 *   commandLine("/play query:lofi", "de")    -> "/spielen lied:lofi"
 *   englishLine("/spielen lofi", "de")       -> "/play lofi"
 */
import type { UiLanguage } from "./i18n/languages"
import list from "./i18n/texts/commands.json"
import { laidOver } from "./i18n/translate"

/** Every command and group with its options. */
export const COMMANDS: Record<string, string[]> = list.commands
/** By language: "/playlist save" is the last word of the command, "query:" an option, "!search" a chat command. */
export const COMMAND_NAMES: Partial<Record<string, Record<string, string>>> = list.names

const word = (key: string, language: UiLanguage) => (language === "en" ? null : laidOver(language, key) || COMMAND_NAMES[language]?.[key] || null)

/** Takes and gives the name with or without its slash. Unknown words stay as they are. */
export const commandName = (name: string, language: UiLanguage): string => {
  const slash = name.startsWith("/")
  const words = (slash ? name.slice(1) : name).split(" ")
  const said = words.map((own, index) => word(`/${words.slice(0, index + 1).join(" ")}`, language) ?? own)
  return `${slash ? "/" : ""}${said.join(" ")}`
}

export const optionName = (name: string, language: UiLanguage) => word(`${name}:`, language) ?? name

/** The longest command at the beginning of a line, and the rest. */
const split = (line: string) => {
  const words = line.trim().split(" ")
  for (let length = Math.min(3, words.length); length > 0; length--) {
    const name = words.slice(0, length).join(" ")
    if (Object.hasOwn(COMMANDS, name)) return { name, rest: words.slice(length).join(" ") }
  }
  return null
}

/** A whole line as it is sent. What people type themselves stays. */
export const commandLine = (line: string, language: UiLanguage): string => {
  const found = split(line)
  if (!found) return line
  const rest = found.rest.replace(/(^|\s)([a-z_]+):/g, (whole, before: string, name: string) => (COMMANDS[found.name].includes(name) ? `${before}${optionName(name, language)}:` : whole))
  return `${commandName(found.name, language)}${rest ? ` ${rest}` : ""}`
}

/** The other way round, for lines that somebody types in their language. English is understood too. */
export const englishLine = (line: string, language: UiLanguage): string => {
  const words = line.trim().split(/\s+/)
  for (let length = Math.min(3, words.length); length > 0; length--) {
    const said = words.slice(0, length).join(" ").toLowerCase()
    const name = Object.hasOwn(COMMANDS, said) ? said : Object.keys(COMMANDS).find((own) => commandName(own, language) === said)
    if (name) return [name, ...words.slice(length)].join(" ")
  }
  return line.trim()
}

/** Names of commands inside a sentence. Addresses, also those of links in Markdown and HTML, are left alone. */
const SAID = /(^|\s|(?<![=\]])["'(\[`>„“‚‘«])(\/[a-z][a-z-]*(?:\s[a-z][a-z_-]*:?)*)(?:(?<=:)|(?![\w/]))/g
export const saidCommands = (text: string, language: UiLanguage): string =>
  language === "en" || !text.includes("/") ? text : text.replace(SAID, (_whole, before: string, line: string) => `${before}${commandLine(line, language)}`)
