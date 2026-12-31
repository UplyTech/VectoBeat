/** Translators: sign-up, decision, own area, and what they get. Also the names of commands on the website. */
import test from "node:test"
import assert from "node:assert/strict"
import { parseCommand } from "@/components/panel/command-line"
import { commandLine, commandName, COMMAND_NAMES, COMMANDS, englishLine } from "@/lib/command-names"
import { exportCommunity, forgetCommunity } from "@/lib/community/own-data"
import { daysFor, MOST_DAYS } from "@/lib/community/translator-rules"
import { decideTranslator, entriesOf, languagesOf, rewardOf, signUpToTranslate, stopTranslating, takeTranslatorDays, thank, WAIT_DAYS } from "@/lib/community/translators"
import { DRAFTS } from "@/lib/i18n/drafts"
import { isOnline, LANGUAGE_CODES, offerLanguages } from "@/lib/i18n/languages"
import { hashOf, indexOf, LISTS } from "@/lib/i18n/source-texts"
import { ONLINE_FROM } from "@/lib/i18n/share"
import { checkWords, isCommandName } from "@/lib/translation-rules"
import { helpers } from "@/lib/translations"
import { detectUiLanguage } from "@/lib/ui-language-detect"
import { createFakePrisma, type Row } from "./fake-prisma"

const ADA = { id: "1000000001", name: "Ada" }
const GUILD = { id: "2000000001", name: "Crew" }
const code = (expected: string) => (error: { code?: string }) => error.code === expected
const world = () => {
  const all: Record<string, Row[]> = { translator: [], translationSuggestion: [], communityOutbox: [], proDay: [], pointBooking: [], achievementUnlock: [] }
  return { all, db: createFakePrisma(all) }
}
const accepted = (count: number, more: Row = {}): Row[] => Array.from({ length: count }, (_, index) => ({ id: `s${index}`, authorId: ADA.id, language: "fr", status: "accepted", reviewedBy: "9", source: `${index}`, ...more }))
const signUp = (db: Row, more: Row = {}, now?: Date) => signUpToTranslate(ADA, { language: "fr", wish: "I grew up in Lyon.", ...more }, db, now)

test("a sign-up needs a language and a few words, and waits for the team", async () => {
  const { db, all } = world()
  await assert.rejects(signUp(db, { language: "xx" }), code("unknown_language"))
  await assert.rejects(signUp(db, { wish: "Hi" }), code("wish_needed"))
  await signUp(db, { showName: true })
  assert.deepEqual((await entriesOf(ADA.id, db)).map((entry) => [entry.language, entry.state, entry.showName]), [["fr", "waiting", true]])
  assert.doesNotMatch(JSON.stringify(await entriesOf(ADA.id, db)), /discordId|decidedBy/)
  assert.deepEqual(await languagesOf(ADA.id, "member", db), [], "not in yet")
  assert.deepEqual(await helpers({ db }), [])
  assert.equal((await languagesOf("9", "translator", db)).length, 8, "the team looks into every language")
  assert.equal(all.communityOutbox.length, 0)
})

test("the decision brings role, message and the own area, and can end again", async () => {
  const { db, all } = world()
  await signUp(db, { showName: true })
  const decide = (state: string, message = "") => decideTranslator({ discordId: ADA.id, language: "fr", state, message, by: "9" }, db)
  await assert.rejects(decide("out"), code("reason_needed"))
  await decide("in", "Welcome")
  assert.deepEqual(all.communityOutbox.map((row) => [row.kind, row.payload.role ?? row.payload.message, row.payload.on]), [["role", "translator", true], ["translator", "Welcome", true]])
  assert.deepEqual(await languagesOf(ADA.id, "member", db), ["fr"])
  assert.deepEqual(await helpers({ db }), [{ name: "Ada", count: 0, languages: ["Français"] }])
  await assert.rejects(decide("in"), code("nothing_to_change"))
  await decide("out", "Thank you for your time")
  assert.deepEqual(all.communityOutbox.slice(2).map((row) => [row.kind, row.payload.on]), [["role", false], ["translator", false]])
  await assert.rejects(signUp(db), code("signed_up_too_soon"))
  await signUp(db, {}, new Date(Date.now() + (WAIT_DAYS + 1) * 86_400_000))
  assert.deepEqual([all.translator[0].state, all.translator[0].message], ["waiting", ""])
  await assert.rejects(decideTranslator({ discordId: "5", language: "fr", state: "in", by: "9" }, db), code("person_missing"))
})

test("the role stays while there is another language", async () => {
  const { db, all } = world()
  for (const language of ["fr", "es"]) all.translator.push({ discordId: ADA.id, language, name: "Ada", state: "in", showName: false })
  await stopTranslating(ADA.id, "fr", db)
  assert.equal(all.communityOutbox.length, 0)
  await stopTranslating(ADA.id, "es", db)
  assert.deepEqual(all.communityOutbox.map((row) => row.payload.on), [false])
})

test("Pro days come in steps, once, and never more than the limit", async () => {
  assert.deepEqual([daysFor(49), daysFor(50), daysFor(1_000_000), MOST_DAYS], [0, 7, 90, 90])
  const { db, all } = world()
  all.translationSuggestion.push(...accepted(60))
  assert.deepEqual(await rewardOf(ADA.id, db), { texts: 0, days: 0 }, "only for translators that were taken in")
  all.translator.push({ discordId: ADA.id, language: "fr", name: "Ada", state: "in", showName: false })
  assert.deepEqual(await rewardOf(ADA.id, db), { texts: 60, days: 7 })
  const { days } = await takeTranslatorDays(ADA.id, GUILD, db)
  assert.equal(days, 7)
  assert.deepEqual([all.proDay[0].guildId, all.proDay[0].source], [GUILD.id, "translation"])
  await assert.rejects(takeTranslatorDays(ADA.id, GUILD, db), code("no_days_yet"))
  all.translationSuggestion.push(...accepted(200, { language: "es" }), ...accepted(200, { reviewedBy: ADA.id }))
  assert.equal((await rewardOf(ADA.id, db)).days, 0, "other languages and what somebody accepted themselves do not count")
  await thank(ADA.id, db)
  assert.deepEqual(all.achievementUnlock.map((row) => [row.achievement, row.level]), [["translator", 2]])
  assert.equal(all.pointBooking.length, 2)
})

test("export and deletion of an account know the translators", async () => {
  const { db, all } = world()
  await signUp(db)
  assert.equal((await exportCommunity(ADA.id, db)).translator.length, 1)
  await forgetCommunity(ADA.id, db, "somebody")
  assert.equal(all.translator.length, 0)
})

test("a language that is not online yet is never chosen by the browser", () => {
  assert.equal(detectUiLanguage("fr", "fr-FR"), "en")
  offerLanguages(["en", "de", "fr"])
  assert.equal(detectUiLanguage(null, "fr-FR"), "fr")
  assert.ok(isOnline("fr") && !isOnline("es"))
  offerLanguages(["en", "de"])
  assert.deepEqual(LANGUAGE_CODES, ["en", "de"])
  assert.equal(ONLINE_FROM, 0.8)
})

test("commands carry their name in the language of the reader", () => {
  assert.equal(commandName("/playlist save", "de"), "/playlist speichern")
  assert.equal(commandName("playlist save", "en"), "playlist save")
  assert.equal(commandLine("/play query:https://a.test/b", "de"), "/spielen lied:https://a.test/b")
  assert.equal(commandLine("/unknown thing", "de"), "/unknown thing")
  assert.equal(englishLine("/Spielen lofi beats", "de"), "/play lofi beats")
  assert.equal(englishLine("/playlist speichern Party", "de"), "/playlist save Party")
  assert.deepEqual(parseCommand("/spielen lied:lofi", "de"), { action: "play", data: { query: "lofi" } })
  assert.deepEqual(parseCommand("/play lofi", "de"), { action: "play", data: { query: "lofi" } })
  assert.deepEqual(parseCommand("/lautstärke 50", "de"), { action: "volume", data: { value: 50 } })
})

test("every prepared text keeps to the rules, and German has a name for everything", () => {
  const { byHash, list } = indexOf(LISTS)
  for (const [language, texts] of Object.entries(DRAFTS)) {
    for (const [source, words] of Object.entries(texts ?? {})) {
      const entry = byHash.get(hashOf(source))
      assert.ok(entry, `${language}: ${source} does not exist`)
      assert.equal(checkWords(entry, words, (key) => texts?.[key] ?? null), words)
    }
  }
  const german = COMMAND_NAMES.de ?? {}
  for (const entry of list.filter((own) => own.kind === "name")) assert.ok(isCommandName(german[entry.text] ?? ""), entry.text)
  assert.ok(Object.keys(COMMANDS).length > 100)
})
