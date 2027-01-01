import test from "node:test"
import assert from "node:assert/strict"
import { importDrafts, listTexts, mySuggestions, onlineLanguages, overlayFor, overlaysForBot, progress, reviewMany, reviewSuggestion, withdrawSuggestion } from "@/lib/translations"
import { type Row } from "./fake-prisma"
import { rules, send, ACTOR, code } from "./support/translations"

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
