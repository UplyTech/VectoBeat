/** What the tests "translations" share. */
import { CATALOGS } from "@/lib/i18n/catalogs"
import { hashOf, suggest } from "@/lib/translations"
import { createFakePrisma, type Row } from "../fake-prisma"

export const ACTOR = { discordId: "9", name: "Kim" }

const TEXTS = {
  website: { catalog: ["Save", "{} songs"], inline: ["Good evening"] },
  bot: { Skip: { de: "Weiter" }, "Volume: {percent}": { de: "Lautstärke: {percent}" }, "Skip the song": { de: "Lied überspringen", kind: "text" } },
}

CATALOGS.de = { Save: "Speichern", "{} songs": "{} Lieder" }

export const world = () => {
  const tables: Record<string, Row[]> = { translationSuggestion: [], translator: [], onlineLanguage: [], communityOutbox: [], teamAudit: [] }
  const defaults = { translationSuggestion: { status: "waiting", authorName: null, reviewedBy: null } }
  return { tables, deps: { db: createFakePrisma(tables, defaults), texts: TEXTS } }
}

export const code = (expected: string) => (error: { code?: string }) => error.code === expected
export const send = (deps: Row, text: string, words: string, more: Row = {}) => suggest({ discordId: "1", name: "Ada", named: false, language: "fr", hash: hashOf(text), words, ...more }, deps)

// ------------------------------------------------------------------ rules, drafts, going online
const RULES = {
  website: { catalog: [], inline: ["Save", "Read <b>this</b> first", "Write to [us](https://a.test/x), please.", "Tom & Jerry"], places: { "app/pricing/page.tsx": "", "lib/email-templates.ts": "", "components/panel/ui.tsx": "" } as Record<string, string> },
  bot: { "Add more with `/play`.": { de: "" }, "/play": { de: "spielen", kind: "name", about: "Play a song." }, "/skip": { de: "überspringen", kind: "name" }, "query:": { de: "lied", kind: "name" } },
}

const short = (text: string) => hashOf(text).slice(0, 10)
RULES.website.places = { "app/pricing/page.tsx": [short("Save"), short("Tom & Jerry")].join(" "), "components/panel/ui.tsx": short("Save"), "lib/email-templates.ts": short("Read <b>this</b> first") }

export const rules = () => {
  const { tables, deps } = world()
  return { tables, deps: { ...deps, texts: RULES } }
}
