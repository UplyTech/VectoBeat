/**
 * Every text that can be translated: which part it belongs to, where it stands and how long it
 * may get. Only for the server. The lists are written by `npm run i18n -- sources` and
 * `python -m src.utils.translation_checks sources`.
 */
import crypto from "crypto"
import { COMMAND_NAMES, COMMANDS } from "../command-names"
import { CATALOGS } from "./catalogs"
import type { UiLanguage } from "./languages"
import { MORE_CATALOGS } from "./more-catalogs"
import botTexts from "./texts/bot.json"
import websiteCatalog from "./texts/website-catalog.json"
import websiteInline from "./texts/website-inline.json"
import websitePlaces from "./texts/website-places.json"

export type Part = "website" | "bot"
export const AREAS = ["website", "panel", "bot", "names", "mail"] as const
export type Area = (typeof AREAS)[number]
/** text: the description or a choice of a command. name: the name of a command or an option. */
export type Kind = "text" | "name" | null

type BotTexts = Record<string, { de: string; kind?: string; about?: string; at?: string[] }>
export type TextLists = { website: { catalog: string[]; inline: string[]; places?: Record<string, string> }; bot: BotTexts }
export const LISTS: TextLists = { website: { catalog: websiteCatalog, inline: websiteInline, places: websitePlaces }, bot: botTexts as BotTexts }

export type Place = { file: string; /** Address, if the file is a page of its own. */ page: string | null }
export type Entry = {
  text: string
  hash: string
  parts: Part[]
  areas: Area[]
  kind: Kind
  /** Most characters a translation may have. */
  limit: number
  places: Place[]
  /** What a name stands for. */
  about: string | null
  /** Position when all files are read from top to bottom. */
  order: number
}

/** Discord cuts nothing, it refuses all commands when one text is longer. */
const LIMITS = { text: 100, name: 32 } as const

export const hashOf = (text: string) => crypto.createHash("sha256").update(text).digest("hex")
const SHORT_HASH = 10

const MAIL = /^lib\/(email-|mailer|contract-confirmation|cancellation-confirm|newsletter\.|plan-notice|yearly-follow-up|community\/mails|stripe-checkout-duties|push\/)/
const PANEL = /^(app\/(control-panel|account)\/|components\/(panel|account)\/|components\/plugin-marketplace|lib\/(server-settings|settings-|panel-|hooks\/))/
const areaOfFile = (file: string): Area => (MAIL.test(file) ? "mail" : PANEL.test(file) ? "panel" : "website")

const placeOf = (file: string, part: Part): Place => {
  // A part of a page stands on that page.
  const page = part === "website" ? /^app((?:\/[a-z-]+)*)\/(?:page|_parts\/[\w-]+)\.tsx$/.exec(file) : null
  return { file: part === "bot" ? `bot/src/${file}` : `frontend/${file}`, page: page ? page[1] || "/" : null }
}

type Index = { list: Entry[]; byHash: Map<string, Entry>; inline: Set<string>; near: Map<string, string[]> }
const known = new WeakMap<TextLists, Index>()

/**
 * Every text once, whole sentences before fragments. Within those the order is mixed
 * but always the same, so that nobody has to work through forty variants of one word.
 */
export const indexOf = (lists: TextLists): Index => {
  const open = known.get(lists)
  if (open) return open
  const byHash = new Map<string, Entry>()
  const near = new Map<string, string[]>()
  const add = (text: string, part: Part, kind: Kind = null) => {
    const hash = hashOf(text)
    const entry = byHash.get(hash) ?? { text, hash, parts: [], areas: [], kind: null, limit: 0, places: [], about: null, order: 0 }
    if (!entry.parts.includes(part)) entry.parts.push(part)
    entry.kind ??= kind
    byHash.set(hash, entry)
    return entry
  }
  const belongs = (entry: Entry, area: Area) => {
    if (!entry.areas.includes(area)) entry.areas.push(area)
  }
  for (const text of [...lists.website.catalog, ...lists.website.inline]) add(text, "website")

  let order = 0
  const short = new Map([...byHash].map(([hash, entry]) => [hash.slice(0, SHORT_HASH), entry]))
  for (const [file, hashes] of Object.entries(lists.website.places ?? {})) {
    const inside = hashes.split(" ").flatMap((hash) => short.get(hash) ?? [])
    inside.forEach((entry, index) => {
      belongs(entry, areaOfFile(file))
      entry.order ||= ++order
      if (entry.places.length < 3) entry.places.push(placeOf(file, "website"))
      if (!near.has(entry.hash)) near.set(entry.hash, [...inside.slice(Math.max(0, index - 2), index), ...inside.slice(index + 1, index + 3)].map((other) => other.text))
    })
  }
  for (const entry of byHash.values()) if (!entry.areas.length) belongs(entry, "website")

  for (const [text, { kind, at, about }] of Object.entries(lists.bot)) {
    const entry = add(text, "bot", kind === "text" || kind === "name" ? kind : null)
    belongs(entry, entry.kind === "name" ? "names" : "bot")
    entry.about ??= about ?? null
    entry.order ||= ++order
    if (entry.kind !== "name") for (const file of at ?? []) if (entry.places.length < 3) entry.places.push(placeOf(file, "bot"))
  }
  for (const entry of byHash.values()) entry.limit = entry.kind ? LIMITS[entry.kind] : entry.text.length * 3 + 200
  const rank = (entry: Entry) => (/^\p{Lu}.*\s/u.test(entry.text) ? 0 : 1)
  const list = [...byHash.values()].sort((a, b) => rank(a) - rank(b) || (a.hash < b.hash ? -1 : 1))
  const index = { list, byHash, inline: new Set(lists.website.inline), near }
  known.set(lists, index)
  return index
}

/** What the files say for a text. German that stands in the code is not known here, but it is there. */
export const fromFiles = (text: string, language: string, lists: TextLists): string | null =>
  (CATALOGS[language as UiLanguage] ?? MORE_CATALOGS[language as UiLanguage])?.[text] || COMMAND_NAMES[language]?.[text] || (language === "de" ? lists.bot[text]?.de : "") || null
export const standsInCode = (entry: Entry, language: string, lists: TextLists) => language === "de" && indexOf(lists).inline.has(entry.text) && !fromFiles(entry.text, "de", lists)

/** The names next to a command or an option, which have to differ from it. As keys, with their English word. */
export const besides = (key: string): Array<{ key: string; word: string }> => {
  if (key.startsWith("/")) {
    const parent = key.slice(0, key.lastIndexOf(" ") + 1)
    return Object.keys(COMMANDS)
      .filter((own) => own !== key && own.slice(0, own.lastIndexOf(" ") + 1) === parent)
      .map((own) => ({ key: own, word: own.slice(Math.max(parent.length, 1)) }))
  }
  if (!key.endsWith(":")) return []
  const own = key.slice(0, -1)
  const others = new Set(Object.values(COMMANDS).filter((options) => options.includes(own)).flat())
  others.delete(own)
  return [...others].map((name) => ({ key: `${name}:`, word: name }))
}
