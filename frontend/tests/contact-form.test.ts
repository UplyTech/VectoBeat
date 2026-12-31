import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createContactHandler } from "@/app/api/contact/route"
import { pictureFile } from "@/lib/blog-pictures"
import { safeFileName } from "@/lib/team/files"

const GOOD = { name: "Mila", email: "mila@example.test", topic: "Partner", message: "Hello", priority: "urgent" }
const send = (body: unknown, deps: { allowed?: boolean; saved?: unknown } = {}) => {
  const kept: Array<Record<string, unknown>> = []
  const post = createContactHandler({ allow: async () => deps.allowed ?? true, save: (async (input: Record<string, unknown>) => (kept.push(input), "saved" in deps ? deps.saved : { id: "1" })) as never })
  return post(new NextRequest(new Request("https://vectobeat.example/api/contact", { method: "POST", body: JSON.stringify(body) }))).then((answer) => ({ status: answer.status, kept }))
}

test("a message that was not stored is not reported as sent", async () => {
  assert.equal((await send(GOOD)).status, 200)
  assert.equal((await send(GOOD, { saved: null })).status, 503)
})

test("long and odd fields are cut or refused, and nobody makes a message urgent", async () => {
  const { status, kept } = await send({ ...GOOD, name: "x".repeat(500), company: { a: 1 } })
  assert.equal(status, 200)
  assert.equal(String(kept[0].name).length, 120)
  assert.equal(kept[0].company, null)
  assert.equal(kept[0].priority, "normal")
  for (const wrong of [null, {}, { ...GOOD, email: "nobody" }, { ...GOOD, message: "  " }]) assert.equal((await send(wrong)).status, 400)
})

test("too many messages from one address are refused", async () => {
  const { status, kept } = await send(GOOD, { allowed: false })
  assert.equal(status, 429)
  assert.equal(kept.length, 0)
})

test("the pictures of the blog are found by their given name only", () => {
  const name = "0b9f1c1e-1111-4222-8333-444455556666"
  assert.equal(pictureFile(`${name}.png`)?.type, "image/png")
  for (const wrong of [`${name}.svg`, `${name}.html`, `../${name}.png`, "..%2f.env", `${name}.png/x`]) assert.equal(pictureFile(wrong), null)
})

test("a file name cut in the middle of an emoji still fits into a header", () => {
  assert.doesNotThrow(() => encodeURIComponent(safeFileName("🎵" + "a".repeat(119))))
})
