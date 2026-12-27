/** The settings the bot reads (bot/src/services/bot_options.py) have to be offered here with the same values. */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { sanitizeSettingsForTier } from "../app/api/bot/server-settings/route"
import { settingValue } from "../components/panel/setting-words"
import { QUEUED } from "../components/panel/message-preview"
import { votesNeeded } from "../components/panel/rights-settings"
import { SERVER_FEATURE_GROUPS, defaultServerFeatureSettings, type ServerFeatureSettings } from "../lib/server-settings"

const clean = (settings: Record<string, unknown>, tier: Parameters<typeof sanitizeSettingsForTier>[1] = "free") =>
  sanitizeSettingsForTier({ ...defaultServerFeatureSettings, ...settings } as ServerFeatureSettings, tier)
const option = (key: string) => SERVER_FEATURE_GROUPS.flatMap((group) => group.options).find((entry) => entry.key === key)
const python = fs.readFileSync(path.join(process.cwd(), "../bot/src/services/bot_options.py"), "utf8")

test("choices, numbers and switches match the bot", () => {
  const choices = python.slice(python.indexOf("CHOICES"), python.indexOf("NUMBERS"))
  const names = [...choices.matchAll(/"(\w+)": \(([^)]*)\)/g)]
  assert.equal(names.length, 5)
  for (const [, key, values] of names) {
    const wanted = [...values.matchAll(/"([^"]+)"/g)].map((match) => match[1])
    assert.deepEqual(option(key)?.choices?.map((choice) => choice.value), wanted, key)
    assert.equal(defaultServerFeatureSettings[key as keyof ServerFeatureSettings], wanted[0], key)
  }
  for (const [, key, standard, min, max] of python.matchAll(/"(\w+)": \((\d+), (\d+), (\d+)\)/g)) {
    assert.deepEqual([defaultServerFeatureSettings[key as keyof ServerFeatureSettings], option(key)?.min, option(key)?.max], [Number(standard), Number(min), Number(max)], key)
  }
  for (const line of [/SWITCHES = \(([^)]*)\)/, /TEXTS = \(([^)]*)\)/]) {
    for (const [, key] of (line.exec(python)?.[1] ?? "").matchAll(/"(\w+)"/g)) assert.ok(option(key), key)
  }
})

test("values are kept within what the bot understands", () => {
  const kept = clean({ playerMessage: "per_song", botTone: "skull", eveningSummary: "silent", leaveAfterMinutes: 999, voteSkipPercent: 3, takeTurns: true, blockedSongs: "Baby Shark, Nickelback" })
  assert.deepEqual([kept.playerMessage, kept.botTone, kept.eveningSummary, kept.leaveAfterMinutes, kept.voteSkipPercent, kept.takeTurns, kept.blockedSongs], ["per_song", "skull", "silent", 60, 10, true, "Baby Shark, Nickelback"])
  assert.equal(clean({ botTone: "pirate" }).botTone, "casual")
  assert.equal(clean({ blockedSongs: "" }).blockedSongs, "", "an emptied list stays empty")
})

test("staying around the clock starts with Starter", () => {
  assert.equal(clean({ stayConnected: true }, "free").stayConnected, false)
  assert.equal(clean({ stayConnected: true }, "starter").stayConnected, true)
})

test("the votes shown are the votes the bot counts", () => {
  assert.deepEqual([votesNeeded(4, 50), votesNeeded(5, 50), votesNeeded(5, 30), votesNeeded(5, 100), votesNeeded(1, 10)], [3, 3, 2, 5, 1])
})

test("values read like a sentence", () => {
  const say = (key: string, value: unknown) => settingValue(key, value, (words) => words.en, (text) => text)
  assert.deepEqual([say("voteSkipPercent", 50), say("leaveAfterMinutes", 1), say("leaveAfterMinutes", 5)], ["more than 50 %", "1 minute", "5 minutes"])
})

test("the preview speaks the way the bot does", () => {
  const tone = fs.readFileSync(path.join(process.cwd(), "../bot/src/utils/tone.py"), "utf8")
  const german = JSON.parse(fs.readFileSync(path.join(process.cwd(), "../bot/src/locales/de.json"), "utf8"))
  for (const words of Object.values(QUEUED)) {
    assert.ok(tone.includes(`mark("${words.en}")`), words.en)
    assert.equal(german[words.en], words.de)
  }
})
