import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createFakePrisma, type Row } from "./fake-prisma"
import { cancellationReference, parseCancellation, submitCancellation } from "@/lib/contract-cancellation"
import { sourceOf } from "./sources"
import { VALID, root } from "./support/contract-cancellation"

test("security review F3: the holder of a recognised account gets a neutral notice at the account address", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [],
    userContact: [{ id: "c1", discordId: "123456789012345678", email: "holder@example.test" }],
  }
  const mails: Array<{ to: string; subject: string; html: string }> = []
  const send = async (mail: { to: string; subject: string; html: string }) => {
    mails.push(mail)
    return { delivered: true }
  }
  const parsed = parseCancellation({
    ...VALID,
    email: "attacker@example.test",
    discordId: "123456789012345678",
    contract: "Pro https://evil.example",
  })
  assert.ok(parsed.ok)
  const { record, delivery } = await submitCancellation(parsed.data, { db: createFakePrisma(tables), send })
  await delivery
  assert.equal(record.holder, "discord_id")
  assert.equal(record.channel, "email", "the entered address gets the fixed-text receipt")
  const notice = mails.find((mail) => mail.to === "holder@example.test")
  assert.ok(notice, "the account address is told")
  assert.match(notice.subject, /Kündigung für dein VectoBeat-Konto eingegangen/)
  assert.match(notice.html, new RegExp(cancellationReference(record.id)))
  assert.match(notice.html, /Warst du das nicht\?/)
  assert.match(notice.html, /support\\?@uplytech/)
  assert.doesNotMatch(notice.html, /evil|attacker|Erika/)
  const toAttacker = mails.find((mail) => mail.to === "attacker@example.test")
  assert.doesNotMatch(toAttacker?.html ?? "", /evil|holder/)
  const support = mails.find((mail) => mail.to === "support@uplytech.de")
  assert.match(support?.html ?? "", /Konto erkannt: discord_id/)

  // Same address as the account: no second mail, the confirmation is enough.
  mails.length = 0
  const own = parseCancellation({ ...VALID, email: "holder@example.test", discordId: "" })
  assert.ok(own.ok)
  const second = await submitCancellation(own.data, { db: createFakePrisma(tables), send })
  await second.delivery
  assert.equal(second.record.holder, "email")
  assert.equal(mails.filter((mail) => mail.to === "holder@example.test").length, 1)

  const ops = fs.readFileSync(path.join(root, "..", "docs", "operations.md"), "utf8")
  assert.match(ops, /Kündigungen über den Kündigungsbutton/)
  assert.match(ops, /nur setzen, wenn die Angaben zu den Kontodaten passen/)
  assert.match(ops, /an die Konto-Adresse des Inhabers schreiben \(nie an die eingegebene Adresse\)/)
})

test("security review F8: strict snowflake, calendar day, email and code-point cuts", () => {
  assert.deepEqual(parseCancellation({ ...VALID, discordId: "Erika#1234" }), { ok: false, error: "discordId" })
  assert.deepEqual(parseCancellation({ ...VALID, discordId: "1234567890123456" }), { ok: false, error: "discordId" })
  assert.deepEqual(parseCancellation({ ...VALID, discordId: "123456789012345678901" }), { ok: false, error: "discordId" })
  assert.equal(parseCancellation({ ...VALID, discordId: "12345678901234567" }).ok, true)
  assert.equal(parseCancellation({ ...VALID, discordId: "" }).ok, true)

  for (const day of ["2026-02-30", "2026-13-01", "2026-04-31", "2026-00-10", "2025-02-29"]) {
    assert.deepEqual(parseCancellation({ ...VALID, endAt: day }), { ok: false, error: "endAt" }, day)
  }
  assert.equal(parseCancellation({ ...VALID, endAt: "2028-02-29" }).ok, true)

  for (const email of ["a b@example.test", "a<b>@example.test", "a@example", "a@-x.test", "a@example.t", `${"a".repeat(65)}@example.test`, `a@${"b".repeat(250)}.test`]) {
    assert.deepEqual(parseCancellation({ ...VALID, email }), { ok: false, error: "email" }, email)
  }
  for (const email of ["erika.muster+vb@mail.example.de", "x@xn--bcher-kva.example", "x@example.xn--p1ai"]) {
    assert.equal(parseCancellation({ ...VALID, email }).ok, true, email)
  }

  // 119 letters plus an emoji (two UTF-16 units): the cut never splits it.
  const parsed = parseCancellation({ ...VALID, name: `${"a".repeat(119)}\u{1F600}\u{1F600}`, contract: "Pro\u0007 Server" })
  assert.ok(parsed.ok)
  if (parsed.ok) {
    assert.equal(Array.from(parsed.data.name).length, 120)
    assert.ok(parsed.data.name.endsWith("\u{1F600}"))
    assert.doesNotMatch(parsed.data.name, /[\uD800-\uDBFF]$/)
    assert.equal(parsed.data.contract, "Pro Server")
  }
})

test("security review F8: the route takes only same-origin JSON", async () => {
   
  const { POST } = require("@/app/api/contract-cancellation/route") as { POST: (r: any) => Promise<Response> }
   
  const { NextRequest } = require("next/server")
  const request = (headers: Record<string, string>) =>
    new NextRequest(new Request("https://vectobeat.example/api/contract-cancellation", { method: "POST", headers, body: JSON.stringify(VALID) }))
  const cross = await POST(request({ "content-type": "application/json", origin: "https://evil.example", "sec-fetch-site": "cross-site" }))
  assert.equal(cross.status, 403)
  const sameSite = await POST(request({ "content-type": "application/json", "sec-fetch-site": "same-site" }))
  assert.equal(sameSite.status, 403)
  const form = await POST(request({ "content-type": "application/x-www-form-urlencoded", "sec-fetch-site": "same-origin" }))
  assert.equal(form.status, 415)
  const text = await POST(request({ "content-type": "text/plain" }))
  assert.equal(text.status, 415)
  const route = sourceOf("app", "api", "contract-cancellation", "route.ts")
  assert.ok(route.indexOf("isSameOriginRequest(request)") < route.indexOf("request.json()"))
})

test("review N7b: the holder notice has a plain text part with the same fixed text", async () => {
  const { holderNoticeMail } = await import("@/lib/contract-cancellation")
  const record = { ...VALID, id: "0f0e0d0c-0b0a-4908-8706-050403020100", receivedAt: new Date("2026-11-19T10:00:00Z"), confirmationSent: false } as never
  for (const language of ["de", "en"] as const) {
    const notice = holderNoticeMail({ ...(record as object), language } as never)
    assert.ok(notice.text, language)
    assert.match(notice.text, /K-0F0E0D0C0B0A/)
    assert.doesNotMatch(notice.text, /\*\*|\\/, "no markdown in the text part")
    assert.doesNotMatch(notice.text, /Erika|Musikzimmer/, "no typed-in fields")
  }
  const source = sourceOf("lib", "contract-cancellation.ts")
  assert.match(source, /html: notice\.html, text: notice\.text/)
})
