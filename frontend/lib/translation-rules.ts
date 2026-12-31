/** What a translation has to keep to. The same rules count for volunteers, for the team and for imported files. */
import { clean, CommunityError } from "./community/core"
import { besides, type Entry } from "./i18n/source-texts"

/** `{}` on the website, `{name}` in the bot. Anything else in braces would be run by Python's format(). */
const HOLES = /\{[^{}]*\}/g
/** Tags and addresses that run code. */
const MARKUP = /<[^\s<>=\d][^<>]*>?|javascript:|data:\s*\w+\//gi
/** Codes for characters. A translation may write the character instead, but not bring new ones. */
const CODES = /&(?:#\w+|[a-z]+);/gi
const LINKS = /(?:https?:\/\/|www\.|discord(?:app)?\.(?:gg|com)\/)\w[^\s)>\]]*/gi
const LINK_TARGETS = /\]\(([^)]*)\)/g
const EVERYBODY = /@(?:everyone|here)\b/gi
/** The bot puts the translated name in by itself, see bot/src/utils/command_names.py. */
const COMMANDS = /`\/[a-z][^`]*`/g

const found = (text: string, pattern: RegExp) => [...text.matchAll(pattern)].map((match) => (match[1] ?? match[0]).toLowerCase().replace(/[.,!?;:]+$/, "")).sort().join("\n")
const same = (entry: Entry, words: string, pattern: RegExp) => found(words, pattern) === found(entry.text, pattern)
const hasStrayBrace = (text: string) => /[{}]/.test(text.replace(HOLES, ""))

/** Discord: letters without capitals, digits, hyphen and underscore. */
export const isCommandName = (name: string) => /^[-_\u02bc\p{L}\p{N}]{1,32}$/u.test(name) && name === name.toLowerCase()

/** Returns the tidied words, or refuses with a code that the page can explain. `now` gives the current name of another command. */
export const checkWords = (entry: Entry, value: unknown, now: (_key: string) => string | null = () => null): string => {
  const words = clean(value, 5000)
  if (!words) throw new CommunityError("empty")
  if (words.length > entry.limit) throw new CommunityError("too_long")
  if (entry.kind === "name") {
    if (!isCommandName(words)) throw new CommunityError("name_letters")
    if (besides(entry.text).some(({ key, word }) => (now(key) ?? word) === words)) throw new CommunityError("name_taken", 409)
    return words
  }
  if (!sameHoles(entry.text, words) || (hasStrayBrace(words) && !hasStrayBrace(entry.text))) throw new CommunityError("placeholders")
  if (!same(entry, words, MARKUP) || (words.match(CODES) ?? []).some((own) => !entry.text.includes(own))) throw new CommunityError("no_markup")
  if (!same(entry, words, LINKS) || !same(entry, words, LINK_TARGETS) || !same(entry, words, EVERYBODY)) throw new CommunityError("links_stay")
  if (!same(entry, words, COMMANDS)) throw new CommunityError("commands_stay")
  return words
}

const sameHoles = (a: string, b: string) => (a.match(HOLES) ?? []).sort().join() === (b.match(HOLES) ?? []).sort().join()
