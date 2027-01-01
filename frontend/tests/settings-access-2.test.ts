import test from "node:test"
import assert from "node:assert/strict"
import { takeSnapshot } from "@/lib/settings"
import { takeOver } from "@/lib/settings/store"
import { BOT_KEYS } from "@/lib/settings/catalog"
import { inside, KEY, fromBot } from "./support/settings-access"

test("the bot gets only what it reads, only with the key from the .env, and only when something is new", async () => {
  const before = process.env.CONTROL_PANEL_API_KEY
  const quiet = console.error
  await inside("admin", true, async ({ db, tables }) => {
    process.env.CONTROL_PANEL_API_KEY = KEY
    assert.deepEqual((await fromBot("", KEY, { db })).body, { managed: false }, "nothing taken over yet")
    await takeOver(db, { DISCORD_TOKEN: "a.b.c", STRIPE_SECRET_KEY: "sk_test_x", SMTP_PASS: "mail-password-x", PAYMENTS_ENABLED: "true" })
    takeSnapshot({ mode: "ready", version: 1, values: {} })
    const first = await fromBot("?start=1", KEY, { db })
    assert.deepEqual([first.status, first.cache], [200, "no-store"])
    assert.deepEqual(first.body.values, { DISCORD_TOKEN: "a.b.c", PAYMENTS_ENABLED: "true" })
    assert.deepEqual(first.body.keys, BOT_KEYS)
    assert.equal(tables.settingState[0].botVersion, 1)
    assert.deepEqual((await fromBot("?version=1", KEY, { db })).body, { managed: true, version: 1, changed: false })
    assert.equal((await fromBot("", "wrong", { db })).status, 401)
    assert.equal((await fromBot("", "", { db })).status, 401)
    assert.equal((await fromBot("", "wrong", { db, limit: async () => false })).status, 429)
    // A key made on the page "Keys" lies in the database and does not count here.
    tables.apiCredential = [{ type: "control_panel", status: "active", value: "vb_made_in_the_panel_123456" }]
    assert.equal((await fromBot("", "vb_made_in_the_panel_123456", { db })).status, 401)
    takeSnapshot({ mode: "waiting" })
    assert.equal((await fromBot("", KEY, { db, load: async () => { throw new Error("away") } })).status, 503)
    console.error = () => undefined
    for (const weak of ["short", "dev_control_panel_api_key", ""]) {
      process.env.CONTROL_PANEL_API_KEY = weak
      assert.equal((await fromBot("", weak, { db })).status, 403, weak)
    }
  }).finally(() => {
    console.error = quiet
    if (before === undefined) delete process.env.CONTROL_PANEL_API_KEY
    else process.env.CONTROL_PANEL_API_KEY = before
  })
})
