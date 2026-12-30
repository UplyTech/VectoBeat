import test from "node:test"
import assert from "node:assert/strict"
import { eventWords, foldRepeats, type LogEvent } from "@/components/panel/security-log"

const event = (given: Partial<LogEvent>): LogEvent => ({ id: "1", kind: "settings", action: "", actor: null, createdAt: "2026-12-26T10:00:00Z", metadata: null, ...given })
const de = (words: { en: string; de: string }) => words.de
const say = (given: Partial<LogEvent>) => eventWords(event(given), de as any, (text) => text)

test("one sentence per event, without codes", () => {
  assert.equal(say({ action: "revoked", metadata: { label: "Website" } }), "Schlüssel „Website“ gelöscht")
  assert.equal(say({ action: "set_expiry", metadata: { label: "Website", expiresAt: null } }), "Schlüssel „Website“ läuft nicht mehr ab")
  assert.equal(say({ action: "used", metadata: { tokenLabel: "Website" } }), "Schlüssel „Website“ benutzt")
  assert.equal(say({ action: "queue_trim", metadata: { removed: 2 } }), "2 doppelte Lieder aus der Warteschlange genommen")
  assert.equal(say({ action: "panel_login" }), "Im Control Panel angemeldet")
  assert.equal(say({ action: "something_new" }), "Something new")
})

test("changed settings are named with old and new value", () => {
  assert.equal(say({ action: "settings_changed", metadata: { changes: [{ key: "skipMode", from: "auto", to: "dj" }] } }), "Skip songs: Only DJs")
  assert.equal(say({ action: "settings_changed", metadata: { changes: [{ key: "autoCrossfade", from: false, to: true }, { key: "webhookSecret" }] } }), "2 Einstellungen geändert: Fade between songs, Secret word")
})

test("the same event in a row becomes one line", () => {
  const same = (id: string) => event({ id, action: "used", metadata: { tokenLabel: "Website" } })
  const folded = foldRepeats([same("1"), same("2"), event({ id: "3", action: "created" }), same("4")])
  assert.deepEqual(folded.map((entry) => [entry.id, entry.times]), [["1", 2], ["3", 1], ["4", 1]])
  assert.equal(foldRepeats([same("1"), event({ id: "2", action: "used", metadata: { tokenLabel: "Website" }, createdAt: "2026-12-25T10:00:00Z" })]).length, 2, "never across days")
})
