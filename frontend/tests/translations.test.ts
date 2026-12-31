/** Translations by volunteers: what they see, what is accepted, how it reaches the pages and the file. */
import test from "node:test"
import assert from "node:assert/strict"
import { CATALOGS } from "@/lib/i18n/catalogs"
import { layOver, translate } from "@/lib/i18n/translate"
import { exportTranslations, hashOf, helpers, importDrafts, listTexts, mySuggestions, nameMe, onlineLanguages, overlayFor, overlaysForBot, progress, reviewMany, reviewSuggestion, suggest, waitingSuggestions, withdrawSuggestion } from "@/lib/translations"
import { createFakePrisma, type Row } from "./fake-prisma"

const ACTOR = { discordId: "9", name: "Kim" }
const TEXTS = {
  website: { catalog: ["Save", "{} songs"], inline: ["Good evening"] },
  bot: { Skip: { de: "Weiter" }, "Volume: {percent}": { de: "Lautstärke: {percent}" }, "Skip the song": { de: "Lied überspringen", kind: "text" } },
}
CATALOGS.de = { Save: "Speichern", "{} songs": "{} Lieder" }
const world = () => {
  const tables: Record<string, Row[]> = { translationSuggestion: [], translator: [], onlineLanguage: [], communityOutbox: [], teamAudit: [] }
  const defaults = { translationSuggestion: { status: "waiting", authorName: null, reviewedBy: null } }
  return { tables, deps: { db: createFakePrisma(tables, defaults), texts: TEXTS } }
}
const code = (expected: string) => (error: { code?: string }) => error.code === expected
const send = (deps: Row, text: string, words: string, more: Row = {}) => suggest({ discordId: "1", name: "Ada", named: false, language: "fr", hash: hashOf(text), words, ...more }, deps)

test("a new language starts with everything open, German only lists what can be changed", async () => {
  const { deps } = world()
  const french = await listTexts({ language: "fr" }, "1", deps)
  assert.equal(french.total, 6)
  assert.equal(french.texts[0].now, null)
  const german = await listTexts({ language: "de", state: "all" }, null, deps)
  assert.equal(german.texts.some((entry) => entry.text === "Good evening"), false, "its German stands in the code")
  assert.equal(german.texts.find((entry) => entry.text === "Save")?.now, "Speichern")
  await assert.rejects(listTexts({ language: "xx" }, null, deps), code("unknown_language"))
  await assert.rejects(listTexts({ language: "en" }, null, deps), code("unknown_language"))
  const [de, fr] = ["de", "fr"].map((id) => progress(deps).then((all) => all.find((entry) => entry.code === id)))
  assert.deepEqual([(await de)?.done, (await de)?.total], [6, 6])
  assert.deepEqual([(await fr)?.done, (await fr)?.total], [0, 6])
})

test("the parts that VectoBeat fills in have to stay", async () => {
  const { deps } = world()
  await assert.rejects(send(deps, "{} songs", "chansons"), code("placeholders"))
  await assert.rejects(send(deps, "Volume: {percent}", "Volume : {pourcent}"), code("placeholders"))
  await assert.rejects(send(deps, "Volume: {percent}", "Volume : {percent.real}"), code("placeholders"))
  await assert.rejects(send(deps, "Volume: {percent}", "Volume : {percent} {"), code("placeholders"))
  await assert.rejects(send(deps, "Skip the song", "x".repeat(101)), code("too_long"))
  await assert.rejects(send(deps, "Save", "  "), code("empty"))
  await assert.rejects(send(deps, "Made up", "Inventé"), code("text_gone"))
  await send(deps, "{} songs", "{} chansons")
  await send(deps, "Volume: {percent}", "Volume : {percent}")
})

test("one suggestion per person and sentence, and it can be changed until somebody has decided", async () => {
  const { tables, deps } = world()
  await send(deps, "Save", "Sauver")
  await send(deps, "Save", "Enregistrer")
  assert.equal(tables.translationSuggestion.length, 1)
  assert.equal(tables.translationSuggestion[0].text, "Enregistrer")
  const { texts } = await listTexts({ language: "fr", state: "all" }, "1", deps)
  assert.deepEqual(texts.find((entry) => entry.text === "Save")?.mine, { words: "Enregistrer", status: "waiting", reason: null })
  assert.equal((await listTexts({ language: "fr" }, "1", deps)).texts.some((entry) => entry.text === "Save"), false, "what is done does not come up again")
  assert.equal((await listTexts({ language: "fr" }, "2", deps)).texts.some((entry) => entry.text === "Save"), true)
  await reviewSuggestion({ actor: ACTOR, id: tables.translationSuggestion[0].id, step: "accept" }, deps)
  await assert.rejects(send(deps, "Save", "Garder"), code("already_accepted"))
})

test("accepting writes the log, replaces the one before and can be taken back", async () => {
  const { tables, deps } = world()
  await send(deps, "Save", "Sauver")
  await send(deps, "Save", "Enregistrer", { discordId: "2" })
  const [first, second] = tables.translationSuggestion
  await reviewSuggestion({ actor: ACTOR, id: first.id, step: "accept" }, deps)
  assert.deepEqual(await overlayFor("fr", deps), { Save: "Sauver" })
  await reviewSuggestion({ actor: ACTOR, id: second.id, step: "accept", words: "Enregistrer !" }, deps)
  assert.deepEqual(await overlayFor("fr", deps), { Save: "Enregistrer !" })
  assert.equal(first.status, "replaced")
  await reviewSuggestion({ actor: ACTOR, id: second.id, step: "decline" }, deps)
  assert.deepEqual(await overlayFor("fr", deps), {})
  assert.deepEqual(tables.teamAudit.map((row) => [row.action, row.ok]), [["accept_translation", true], ["accept_translation", true], ["decline_translation", true]])
  assert.equal(tables.communityOutbox.length, 1, "one errand for the bot is enough")
  assert.doesNotMatch(JSON.stringify(tables.teamAudit), /Enregistrer/)
  await assert.rejects(reviewSuggestion({ actor: ACTOR, id: "nope", step: "accept" }, deps), code("not_found"))
  await assert.rejects(reviewSuggestion({ actor: ACTOR, id: first.id, step: "accept", words: "" }, deps), code("empty"))
})

test("the export is a complete language file for website or bot", async () => {
  const { tables, deps } = world()
  await send(deps, "Save", "Enregistrer")
  await send(deps, "Skip", "Suivant")
  for (const row of tables.translationSuggestion) await reviewSuggestion({ actor: ACTOR, id: row.id, step: "accept" }, deps)
  assert.deepEqual(await exportTranslations("fr", "website", deps), { "Good evening": "", Save: "Enregistrer", "{} songs": "" })
  assert.deepEqual(await exportTranslations("fr", "bot", deps), { "@language": "Français", Skip: "Suivant", "Volume: {percent}": "", "Skip the song": "" })
  assert.deepEqual(await exportTranslations("de", "website", deps), { Save: "Speichern", "{} songs": "{} Lieder" })
})

test("only people who want it are named, and they can change their mind", async () => {
  const { tables, deps } = world()
  await send(deps, "Save", "Enregistrer", { named: true })
  await send(deps, "Skip", "Suivant", { discordId: "2", name: "Bo" })
  for (const row of tables.translationSuggestion) await reviewSuggestion({ actor: ACTOR, id: row.id, step: "accept" }, deps)
  assert.deepEqual(await helpers(deps), [{ name: "Ada", count: 1, languages: [] }])
  await nameMe({ discordId: "1", name: "Ada", named: false }, deps)
  assert.deepEqual(await helpers(deps), [])
  const waiting = await waitingSuggestions({}, deps)
  assert.doesNotMatch(JSON.stringify(waiting), /"1"|"2"|authorId/, "the team sees no account numbers")
})

test("accepted texts lie over the catalogue without a new version", () => {
  assert.equal(translate("Save", "de"), "Speichern")
  layOver("de", { Save: "Sichern", "{} friends": "{} Freunde" })
  assert.equal(translate("Save", "de"), "Sichern")
  assert.equal(translate("3 friends", "de"), "3 Freunde")
  assert.equal(translate("3 songs", "de"), "3 Lieder")
  layOver("de", {})
  assert.equal(translate("Save", "de"), "Speichern")
})

// ------------------------------------------------------------------ rules, drafts, going online
const RULES = {
  website: { catalog: [], inline: ["Save", "Read <b>this</b> first", "Write to [us](https://a.test/x), please.", "Tom & Jerry"], places: { "app/pricing/page.tsx": "", "lib/email-templates.ts": "", "components/panel/ui.tsx": "" } as Record<string, string> },
  bot: { "Add more with `/play`.": { de: "" }, "/play": { de: "spielen", kind: "name", about: "Play a song." }, "/skip": { de: "überspringen", kind: "name" }, "query:": { de: "lied", kind: "name" } },
}
const short = (text: string) => hashOf(text).slice(0, 10)
RULES.website.places = { "app/pricing/page.tsx": [short("Save"), short("Tom & Jerry")].join(" "), "components/panel/ui.tsx": short("Save"), "lib/email-templates.ts": short("Read <b>this</b> first") }
const rules = () => {
  const { tables, deps } = world()
  return { tables, deps: { ...deps, texts: RULES } }
}

test("tags, codes, foreign links and changed commands are refused", async () => {
  const { deps } = rules()
  const cases: Array<[string, string, string]> = [
    ["Save", "<b>Garder</b>", "no_markup"],
    ["Save", "<script>alert(1)</script>", "no_markup"],
    ["Save", "<img src=x onerror=alert(1)", "no_markup"],
    ["Save", "javascript:alert(1)", "no_markup"],
    ["Save", "Garder &lt;b&gt;", "no_markup"],
    ["Save", "Garder https://evil.test", "links_stay"],
    ["Save", "[Garder](/evil)", "links_stay"],
    ["Save", "Garder @everyone", "links_stay"],
    ["Write to [us](https://a.test/x), please.", "Écris [nous](https://b.test/x), merci.", "links_stay"],
    ["Add more with `/play`.", "Ajoute avec `/jouer`.", "commands_stay"],
    ["/play", "Jouer", "name_letters"],
    ["/play", "jouer ici", "name_letters"],
    ["/play", "x".repeat(33), "too_long"],
    ["/play", "skip", "name_taken"],
  ]
  for (const [text, words, wanted] of cases) await assert.rejects(send(deps, text, words), code(wanted), `${text} -> ${words}`)
  await send(deps, "Read <b>this</b> first", "Lis <b>ceci</b> d'abord")
  await send(deps, "Write to [us](https://a.test/x), please.", "Merci de [nous](https://a.test/x) écrire.")
  await send(deps, "Add more with `/play`.", "`/play` en ajoute.")
  await send(deps, "Tom & Jerry", "Tom & Jerry <3")
  await send(deps, "/play", "écouter")
})

test("each text knows its part, its place and its neighbours", async () => {
  const { deps } = rules()
  const list = async (area: string) => (await listTexts({ language: "fr", area, order: "place" }, null, deps)).texts
  assert.deepEqual((await list("website")).map((row) => row.text), ["Save", "Tom & Jerry", "Write to [us](https://a.test/x), please."])
  const [save] = await list("panel")
  assert.deepEqual([save.areas, save.places[0], save.near], [["website", "panel"], { file: "frontend/app/pricing/page.tsx", page: "/pricing" }, ["Tom & Jerry"]])
  assert.deepEqual((await list("mail")).map((row) => row.text), ["Read <b>this</b> first"])
  const names = await list("names")
  assert.deepEqual([names[0].text, names[0].limit, names[0].about], ["/play", 32, "Play a song."])
  const french = (await progress(deps)).find((entry) => entry.code === "fr")
  assert.deepEqual(french?.areas.names, { done: 0, total: 3 })
})

test("drafts from a file count for nothing until somebody accepts them", async () => {
  const { tables, deps } = rules()
  await send(deps, "Tom & Jerry", "Tom et Jerry", { discordId: "2" })
  await reviewSuggestion({ actor: ACTOR, id: tables.translationSuggestion[0].id, step: "accept" }, deps)
  const texts = { "@language": "Français", Save: "Garder", "Tom & Jerry": "Autre", "Add more with `/play`.": "Sans commande", "/skip": "passer", Unknown: "Inconnu", "query:": "" }
  assert.deepEqual(await importDrafts({ actor: ACTOR, language: "fr", texts }, deps), { added: 2, known: 2, refused: 1 })
  assert.deepEqual(await importDrafts({ actor: ACTOR, language: "fr", texts }, deps), { added: 2, known: 2, refused: 1 }, "the same file again changes nothing")
  const drafts = tables.translationSuggestion.filter((row) => row.status === "draft")
  assert.equal(drafts.length, 2)
  drafts.forEach((row, index) => (row.id = `draft-${index}`))
  const save = async () => (await listTexts({ language: "fr", q: "save", state: "all" }, "1", deps)).texts[0]
  assert.deepEqual([(await save()).now, (await save()).draft], [null, "Garder"])
  assert.deepEqual(await overlayFor("fr", deps), { "Tom & Jerry": "Tom et Jerry" })
  // A better version replaces the draft.
  await send(deps, "Save", "Enregistrer")
  await reviewSuggestion({ actor: ACTOR, id: tables.translationSuggestion.find((row) => row.text === "Enregistrer")!.id, step: "accept" }, deps)
  assert.equal(tables.translationSuggestion.some((row) => row.status === "draft" && row.source === "Save"), false)
  await assert.rejects(importDrafts({ actor: ACTOR, language: "fr", texts: [] }, deps), code("no_texts"))
  await assert.rejects(importDrafts({ actor: ACTOR, language: "xx", texts }, deps), code("unknown_language"))
})

test("a language goes online with 80 percent and stays there", async () => {
  const { tables, deps } = rules()
  const words: Record<string, string> = { Save: "Garder", "Read <b>this</b> first": "Lis <b>ceci</b>", "Tom & Jerry": "Tom et Jerry", "Add more with `/play`.": "`/play` en ajoute", "/play": "jouer", "/skip": "passer", "query:": "chanson" }
  const accept = async (text: string) => {
    await send(deps, text, words[text])
    await reviewSuggestion({ actor: ACTOR, id: tables.translationSuggestion.at(-1)!.id, step: "accept" }, deps)
  }
  const online = async () => (await onlineLanguages(deps)).includes("fr")
  for (const text of Object.keys(words).slice(0, 6)) await accept(text)
  assert.equal(await online(), false, "6 of 8 are 75 percent")
  assert.deepEqual((await overlaysForBot(deps) as Row).online, { de: "Deutsch" })
  await accept("query:")
  assert.equal(await online(), true)
  const bot = await overlaysForBot(deps) as Row
  assert.deepEqual([bot.online, bot.languages.fr["/play"]], [{ de: "Deutsch", fr: "Français" }, "jouer"])
  assert.deepEqual(await overlaysForBot({ ...deps, mark: bot.mark }), { unchanged: true })
  assert.equal((await overlayFor("fr", deps))["/play"], "jouer", "the website shows the names too")
  await reviewSuggestion({ actor: ACTOR, id: tables.translationSuggestion[0].id, step: "decline", reason: "Wrong word" }, deps)
  assert.equal(await online(), true)
  assert.equal(tables.teamAudit.filter((row) => row.action === "language_online").length, 1)
})

test("many at once: what does not fit stays, two equal names are not possible", async () => {
  const { tables, deps } = rules()
  await send(deps, "/play", "marche")
  await send(deps, "/skip", "marche", { discordId: "2" })
  await send(deps, "Save", "Garder")
  const ids = tables.translationSuggestion.map((row) => row.id)
  assert.deepEqual(await reviewMany({ actor: ACTOR, ids: [...ids, "nope"], step: "accept" }, deps), { done: 2, left: 2 })
  assert.deepEqual(tables.translationSuggestion.map((row) => row.status), ["accepted", "waiting", "accepted"])
  assert.deepEqual(await reviewMany({ actor: ACTOR, ids: [ids[1]], step: "decline", reason: "Already taken" }, deps), { done: 1, left: 0 })
  assert.deepEqual(tables.teamAudit.map((row) => [row.action, row.details.count]), [["accept_translations", 3], ["decline_translations", 1]])
  await assert.rejects(reviewMany({ actor: ACTOR, ids: [], step: "accept" }, deps), code("nothing_to_change"))
})

test("people see what became of their suggestions and can take them back", async () => {
  const { tables, deps } = rules()
  await send(deps, "Save", "Garder")
  await send(deps, "Tom & Jerry", "Tom et Jerry")
  await reviewSuggestion({ actor: ACTOR, id: tables.translationSuggestion[0].id, step: "decline", reason: "We say Enregistrer" }, deps)
  const { suggestions } = await mySuggestions("1", { language: "fr", state: "declined" }, deps)
  assert.deepEqual(suggestions.map((row) => [row.words, row.reason]), [["Garder", "We say Enregistrer"]])
  assert.equal((await mySuggestions("2", {}, deps)).total, 0)
  await assert.rejects(withdrawSuggestion("2", tables.translationSuggestion[1].id, deps), code("not_found"))
  await withdrawSuggestion("1", tables.translationSuggestion[1].id, deps)
  assert.equal(tables.translationSuggestion.length, 1)
  await send(deps, "Save", "Enregistrer")
  assert.deepEqual([tables.translationSuggestion[0].status, tables.translationSuggestion[0].reason], ["waiting", null], "a new try after a no")
})
