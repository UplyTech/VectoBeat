import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { subscribe, tables } from "./support/newsletter-double-opt-in"

test("M11: a migration deletes the sign-ups from before double opt-in and nothing else", async () => {
  const dir = path.join("prisma", "history")
  const name = fs.readdirSync(dir).find((entry) => entry.endsWith("_delete-newsletter-without-double-opt-in"))
  assert.ok(name, "no migration deletes the legacy sign-ups")
  assert.ok(name > "20261119160000", "must run after the double opt-in columns exist")
  const sql = fs
    .readFileSync(path.join(dir, name, "migration.sql"), "utf8")
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
  assert.equal(sql, "DELETE FROM `newsletter_subscribers` WHERE `confirmed_at` IS NULL AND `confirmation_sent_at` IS NULL;")
  // The same condition applied to the rows that exist after a deploy: only
  // the legacy row matches; confirmed and pending (mail sent) rows stay.
  await subscribe({ email: "pending@example.org" })
  tables.newsletterSubscriber.push(
    { id: "legacy", email: "old@example.org", confirmedAt: null, confirmationSentAt: null },
    { id: "confirmed", email: "fan@example.org", confirmedAt: new Date(), confirmationSentAt: new Date() },
  )
  const matches = tables.newsletterSubscriber.filter((row) => row.confirmedAt == null && row.confirmationSentAt == null)
  assert.deepEqual(matches.map((row) => row.id), ["legacy"])
  const pending = tables.newsletterSubscriber.find((row) => row.email === "pending@example.org")
  assert.ok(pending?.confirmationSentAt instanceof Date, "a new sign-up must never look like a legacy row")
})
