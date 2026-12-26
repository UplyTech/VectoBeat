import test from "node:test"
import assert from "node:assert/strict"
import { sanitizeSettingsForTier } from "../app/api/bot/server-settings/route"
import { SERVER_FEATURE_GROUPS, defaultServerFeatureSettings, type ServerFeatureSettings } from "../lib/server-settings"

const clean = (settings: Record<string, unknown>, tier: Parameters<typeof sanitizeSettingsForTier>[1] = "free") =>
  sanitizeSettingsForTier({ ...defaultServerFeatureSettings, ...settings } as ServerFeatureSettings, tier)

test("rules for adding, skipping and sorting are kept, unknown values are not", () => {
  const kept = clean({ addMode: "vote", skipMode: "dj", sortMode: "everyone" })
  assert.deepEqual([kept.addMode, kept.skipMode, kept.sortMode], ["vote", "dj", "everyone"])
  assert.equal(clean({ addMode: "whoever" }).addMode, "auto")
})

test("the older switch follows the rule for adding", () => {
  assert.equal(clean({ addMode: "dj", collaborativeQueue: true }).collaborativeQueue, false)
  assert.equal(clean({ addMode: "vote", collaborativeQueue: false }).collaborativeQueue, true)
  assert.equal(clean({ collaborativeQueue: false }).collaborativeQueue, false)
})

test("music sources are one decision", () => {
  assert.equal(clean({ sourceAccessLevel: "extended", multiSourceStreaming: false }, "starter").multiSourceStreaming, true)
  assert.equal(clean({ sourceAccessLevel: "core", multiSourceStreaming: true }, "pro").multiSourceStreaming, false)
  assert.equal(clean({ sourceAccessLevel: "extended" }, "free").sourceAccessLevel, "core")
})

test("limits for songs stay within their range", () => {
  assert.deepEqual([clean({}).maxSongMinutes, clean({}).songsPerPerson], [0, 0])
  assert.equal(clean({ maxSongMinutes: 15 }).maxSongMinutes, 15)
  assert.equal(clean({ maxSongMinutes: -3 }).maxSongMinutes, 0)
  assert.equal(clean({ songsPerPerson: 9999 }).songsPerPerson, 500)
})

test("members see nothing until the owner opens the page", () => {
  assert.equal(clean({}).memberAccess, "none")
  assert.equal(clean({ memberAccess: "look" }).memberAccess, "look")
  assert.equal(clean({ memberAccess: "admin" }).memberAccess, "none")
})

test("the colour is free from Starter on, the prefix switch in every plan", () => {
  assert.equal(clean({ brandingAccentColor: "#12ab34" }, "free").brandingAccentColor, defaultServerFeatureSettings.brandingAccentColor)
  assert.equal(clean({ brandingAccentColor: "#12ab34" }, "starter").brandingAccentColor, "#12AB34")
  assert.equal(clean({ prefixEnabled: false }, "free").prefixEnabled, false)
})

test("events are kept by name", () => {
  assert.deepEqual(clean({ webhookEvents: ["track_start", "nope"] }, "pro").webhookEvents, ["track_start"])
})

test("no setting is listed twice", () => {
  const keys = SERVER_FEATURE_GROUPS.flatMap((group) => group.options.map((option) => option.key))
  assert.equal(new Set(keys).size, keys.length)
})

test("the older second colour becomes the colour, unless one was chosen", () => {
  assert.deepEqual([clean({ embedAccentColor: "#112233" }, "pro").brandingAccentColor, clean({ embedAccentColor: "#112233" }, "pro").embedAccentColor], ["#112233", ""])
  assert.equal(clean({ embedAccentColor: "#112233", brandingAccentColor: "#445566" }, "pro").brandingAccentColor, "#445566")
})
