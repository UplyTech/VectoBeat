/**
 * R5-3: the blog upload accepts only JPEG, PNG, WebP and GIF. The declared
 * MIME type is looked up as an own key (no prototype keys such as
 * "constructor"), and the file content must carry the magic bytes of that
 * same type. The extension comes from the detected type.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"

/* eslint-disable @typescript-eslint/no-require-imports */
const db = require("@/lib/db") as Record<string, unknown>
const fsp = require("fs/promises") as Record<string, unknown>
const upload = require("@/app/api/upload/route") as { POST: (req: NextRequest) => Promise<Response> }
/* eslint-enable @typescript-eslint/no-require-imports */

const ADMIN = "333333333333333333"
const KEY = `vbk_${ADMIN}_signature`
const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a0fa0000000049454e44ae426082", "hex")

const written: string[] = []
const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}
test.beforeEach(() => {
  written.length = 0
  patch(db, "verifyUserApiKey", (key: string, id: string) => key === KEY && id === ADMIN)
  patch(db, "getStoredUserProfile", async (id: string) => ({ id, guilds: [] }))
  patch(db, "getUserRole", async () => "admin")
  patch(fsp, "mkdir", async () => undefined)
  patch(fsp, "writeFile", async (file: string) => {
    written.push(String(file))
  })
})
test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

const send = (content: BlobPart, type: string, name = "x.bin") => {
  const form = new FormData()
  form.set("file", new File([content], name, { type }))
  return upload.POST(
    new NextRequest(
      new Request("https://vectobeat.example/api/upload", {
        method: "POST",
        headers: { authorization: `Bearer ${KEY}`, cookie: `discord_user_id=${ADMIN}` },
        body: form,
      }),
    ),
  )
}

test("prototype keys are not accepted as MIME types", async () => {
  for (const type of ["constructor", "tostring", "__proto__", "hasownproperty"]) {
    const res = await send(PNG, type)
    assert.equal(res.status, 400, `type ${type} was accepted`)
  }
  assert.deepEqual(written, [])
})

test("content without the magic bytes of the declared type is refused", async () => {
  assert.equal((await send("<script>alert(1)</script>", "image/png", "x.png")).status, 400)
  assert.equal((await send(PNG, "image/jpeg", "x.jpg")).status, 400)
  assert.deepEqual(written, [])
})

test("a real PNG is stored with the extension of its detected type", async () => {
  const res = await send(PNG, "image/png", "x.html")
  assert.equal(res.status, 200)
  const body = (await res.json()) as { url: string }
  assert.match(body.url, /^\/uploads\/blog\/[0-9a-f-]+\.png$/)
  assert.equal(written.length, 1)
  assert.ok(written[0].endsWith(".png"))
})
