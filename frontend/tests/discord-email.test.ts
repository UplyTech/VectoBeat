import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { verifiedDiscordEmail } from "@/lib/discord-email"

test("only a Discord-verified email counts", () => {
  assert.equal(verifiedDiscordEmail({ email: "a@example.test", verified: true }), "a@example.test")
  assert.equal(verifiedDiscordEmail({ email: "a@example.test", verified: false }), null)
  assert.equal(verifiedDiscordEmail({ email: "a@example.test" }), null)
  assert.equal(verifiedDiscordEmail({ email: "a@example.test", verified: "true" }), null)
  assert.equal(verifiedDiscordEmail({ email: "  ", verified: true }), null)
  assert.equal(verifiedDiscordEmail(null), null)
})

test("the Discord callback stores and forwards only the verified email", () => {
  const source = fs.readFileSync("app/api/auth/discord/callback/route.ts", "utf8")
  assert.ok(source.includes("verifiedDiscordEmail(userData)"))
  assert.ok(!source.includes("userData.email"), "the raw Discord email is still used")
})
