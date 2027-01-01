/** Translations by volunteers: what they see, what is accepted, how it reaches the pages and the file. */
import test from "node:test"
import assert from "node:assert/strict"
import { layOver, translate } from "@/lib/i18n/translate"
import { exportTranslations, helpers, listTexts, nameMe, overlayFor, progress, reviewSuggestion, waitingSuggestions } from "@/lib/translations"
import { world, code, send, ACTOR, rules } from "./support/translations"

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
