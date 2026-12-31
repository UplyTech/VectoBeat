import { commandName, optionName } from "./command-names"
import { LANGUAGES, type UiLanguage } from "./i18n/languages"
import { pick, type Words } from "./i18n/translate"

/**
 * The commands as the running bot describes them (bot/src/utils/command_info.py).
 * Nothing here names a command: whatever the bot adds, renames or removes is
 * right on the website, in the Control Panel and in /help at once.
 */
export type CommandParameter = { name: string; description: Words; required: boolean; type: string; choices: Words[]; min: number | null; max: number | null }
export type BotCommand = {
  /** Without the slash: "playlist save" */
  name: string
  description: Words
  category: Words
  /** Button on the first page of /help it belongs to, null for the less common ones. */
  topic: Words | null
  usage: string
  example: string
  words: string
  /** Rights somebody needs in Discord, such as "Manage Server". */
  needs: Words[]
  serverOnly: boolean
  /** Names that work as a chat message, without the prefix. */
  chatNames: string[]
  parameters: CommandParameter[]
}
export type BotCommandGroup = { category: Words; commands: BotCommand[] }

const string = (value: unknown) => (typeof value === "string" ? value : "")
const strings = (value: unknown) => (Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === "string") : [])
const number = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : null)
const list = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter((entry) => entry && typeof entry === "object") : [])

/** Reads the feed. Entries that cannot be used are left out. */
export const readCommands = (feed: unknown): BotCommand[] =>
  list(feed).flatMap((entry) => {
    const name = string(entry.name).trim().replace(/^\/+/, "")
    if (!name) return []
    const books = (entry.translations && typeof entry.translations === "object" ? entry.translations : {}) as Record<string, Record<string, unknown>>
    const words = (value: unknown): Words => {
      const en = string(value)
      const others = (Object.keys(LANGUAGES) as UiLanguage[]).filter((code) => code !== "en" && string(books[code]?.[en])).map((code) => [code, string(books[code][en])])
      return { en, ...Object.fromEntries(others) }
    }
    return [
      {
        name,
        description: words(entry.description),
        category: words(string(entry.category) || "Other"),
        topic: string(entry.topic) ? words(entry.topic) : null,
        usage: string(entry.usage) || `/${name}`,
        example: string(entry.example),
        words: string(entry.words),
        needs: strings(entry.needs).map(words),
        serverOnly: entry.serverOnly === true,
        chatNames: strings(entry.chatNames),
        parameters: list(entry.parameters).map((parameter) => ({
          name: string(parameter.name),
          description: words(parameter.description),
          required: parameter.required === true,
          type: string(parameter.type) || "string",
          choices: strings(parameter.choices).map(words),
          min: number(parameter.min),
          max: number(parameter.max),
        })),
      },
    ]
  })

const groupBy = (commands: BotCommand[], wordsOf: (command: BotCommand) => Words | null) => {
  const groups = new Map<string, { name: Words; commands: BotCommand[] }>()
  for (const command of commands) {
    const name = wordsOf(command)
    if (!name) continue
    const group = groups.get(name.en) ?? { name, commands: [] }
    group.commands.push(command)
    groups.set(name.en, group)
  }
  return [...groups.values()]
}

/** In the order of the bot, the most important first. */
export const groupCommands = (commands: BotCommand[]): BotCommandGroup[] => groupBy(commands, (command) => command.category).map(({ name, commands: members }) => ({ category: name, commands: members }))

/** The commands people need first, by what they are for. */
export const commandPicker = (commands: BotCommand[]) => groupBy(commands, (command) => command.topic)

export const searchCommands = (commands: BotCommand[], wish: string, language: UiLanguage): BotCommand[] => {
  const words = wish.toLowerCase().replace(/^\s*\//, "").split(/\s+/).filter(Boolean)
  if (!words.length) return commands
  return commands.filter((command) => {
    const texts = [command.description, command.category, ...command.parameters.flatMap((parameter) => [parameter.description, ...parameter.choices])]
    const all = [command.name, commandName(command.name, language), command.words, ...command.chatNames, ...texts.map((text) => pick(text, language))].join(" ").toLowerCase()
    return words.every((word) => all.includes(word))
  })
}

/** The line as Discord shows it before sending, with the names of the language. */
export const writeCommand = (command: BotCommand, values: Record<string, string>, language: UiLanguage = "en") =>
  [commandName(`/${command.name}`, language), ...command.parameters.filter((parameter) => values[parameter.name]?.trim()).map((parameter) => `${optionName(parameter.name, language)}:${values[parameter.name].trim()}`)].join(" ")
