import test from "node:test"
import assert from "node:assert/strict"
import { generateKeyPairSync, sign } from "node:crypto"
import { NextRequest } from "next/server"

const { publicKey, privateKey } = generateKeyPairSync("ed25519")
process.env.DISCORD_INTERACTIONS_PUBLIC_KEY = publicKey.export({ format: "der", type: "spki" }).subarray(12).toString("hex")

const send = async (body: unknown, forged = false) => {
  const { POST } = require("@/app/api/discord/interactions/route") as typeof import("@/app/api/discord/interactions/route")
  const raw = JSON.stringify(body)
  const signature = sign(null, Buffer.from(`1700000000${raw}${forged ? "x" : ""}`), privateKey).toString("hex")
  return POST(new NextRequest(new Request("https://vectobeat.example/api/discord/interactions", { method: "POST", body: raw, headers: { "x-signature-ed25519": signature, "x-signature-timestamp": "1700000000" } })))
}

test("Discord's signature is accepted, a wrong one is not", async () => {
  const pong = await send({ type: 1 })
  assert.equal(pong.status, 200)
  assert.deepEqual(await pong.json(), { type: 1 })
  assert.equal((await send({ type: 1 }, true)).status, 401)
})

test("the answer speaks the language of the person", async () => {
  const words = async (locale: string) => (await (await send({ type: 2, locale, guild_id: "123456789012345678", data: { name: "panel" } })).json()).data.components[0].components[0]
  assert.equal((await words("de")).label, "Control Panel öffnen")
  const button = await words("fr")
  assert.equal(button.label, "Open the Control Panel")
  assert.match(button.url, /\/api\/auth\/discord\/login\?/)
})
