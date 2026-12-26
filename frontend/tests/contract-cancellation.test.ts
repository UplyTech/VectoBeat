/**
 * § 312k BGB: cancellation button "Verträge hier kündigen", reachable without
 * sign-in, confirmation page with the details of Abs. 3 and an email
 * confirmation (Abs. 4). Database and mail are stubs; the network is blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createFakePrisma, type Row } from "./fake-prisma"
import {
  CANCELLATION_COPY,
  cancellationResponse,
  cancellationReference,
  hashConfirmToken,
  cancellationSummary,
  parseCancellation,
  submitCancellation,
} from "@/lib/contract-cancellation"
import { purgeExpiredPersonalData } from "@/lib/retention"
import { ContractCancellationForm } from "@/components/contract-cancellation-form"
import { LINKS } from "@/lib/site-links"
import { terms } from "@/lib/legal/terms"
import { privacy } from "@/lib/legal/privacy"
import { documentText, listOpenPlaceholders } from "@/lib/legal/types"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch
// The Stripe SDK uses node:http(s), not fetch: block that too.
// eslint-disable-next-line @typescript-eslint/no-require-imports
for (const mod of [require("node:https"), require("node:http")]) {
  mod.request = () => {
    throw new Error("network access is disabled in this test")
  }
}

const root = path.join(__dirname, "..")
const VALID = {
  name: "Erika Muster",
  email: "Erika@Example.test",
  discordId: "565656565656565656",
  contract: "Pro für Server Musikzimmer",
  kind: "ordinary",
  endAt: "earliest",
  language: "de",
}

test("the footer links the button on every page, labelled as § 312k requires (DE/EN)", () => {
  const footer = fs.readFileSync(path.join(root, "components", "footer.tsx"), "utf8")
  assert.match(footer, /<SmartLink link=\{LINKS\.cancelContracts\} className="btn /)
  assert.deepEqual(LINKS.cancelContracts.label, { en: "Cancel contracts here", de: "Verträge hier kündigen" })
  assert.equal(LINKS.cancelContracts.href, "/vertraege-kuendigen")
  assert.equal(CANCELLATION_COPY.de.title, "Verträge hier kündigen")
  assert.equal(CANCELLATION_COPY.en.title, "Cancel contracts here")
  assert.equal(CANCELLATION_COPY.de.submit, "Jetzt kündigen")
  assert.equal(CANCELLATION_COPY.en.submit, "Cancel now")
})

test("page and route need no sign-in", () => {
  const page = fs.readFileSync(path.join(root, "app", "vertraege-kuendigen", "page.tsx"), "utf8")
  const route = fs.readFileSync(path.join(root, "app", "api", "contract-cancellation", "route.ts"), "utf8")
  for (const source of [page, route]) {
    assert.doesNotMatch(source, /requireUser|requireStaff|verifyRequestForUser|getSession/)
  }
})

test("the confirmation page asks for everything § 312k Abs. 2 Satz 3 Nr. 1 lists", () => {
  const html = renderToStaticMarkup(createElement(ContractCancellationForm, { language: "de" }))
  assert.match(html, /Ordentliche Kündigung/)
  assert.match(html, /Außerordentliche Kündigung/)
  assert.match(html, /name="name"/)
  assert.match(html, /name="discordId"/)
  assert.match(html, /name="contract"/)
  assert.match(html, /Zum nächstmöglichen Zeitpunkt/)
  assert.match(html, /Zu einem bestimmten Datum/)
  assert.match(html, /name="email"/)
  assert.match(html, /Jetzt kündigen/)
  const en = renderToStaticMarkup(createElement(ContractCancellationForm, { language: "en" }))
  assert.match(en, /Cancel contracts here/)
  assert.match(en, /Cancel now/)
})

test("parsing requires only the email address, and a reason for an extraordinary cancellation", () => {
  assert.equal(parseCancellation({ ...VALID, name: " " }).ok, true)
  assert.equal(parseCancellation({ ...VALID, contract: "" }).ok, true)
  assert.equal(parseCancellation({ email: "nur@example.test" }).ok, true)
  assert.deepEqual(parseCancellation({ ...VALID, email: "kein-at" }), { ok: false, error: "email" })
  assert.deepEqual(parseCancellation({ ...VALID, kind: "extraordinary" }), { ok: false, error: "reason" })
  assert.deepEqual(parseCancellation({ ...VALID, endAt: "morgen" }), { ok: false, error: "endAt" })
  const parsed = parseCancellation({ ...VALID, kind: "extraordinary", reason: "Dienst fällt seit Wochen aus", endAt: "2026-12-31" })
  assert.equal(parsed.ok, true)
  if (parsed.ok) {
    assert.equal(parsed.data.email, "erika@example.test")
    assert.equal(parsed.data.endAt, "2026-12-31")
    assert.equal(parsed.data.reason, "Dienst fällt seit Wochen aus")
  }
  // An ordinary cancellation drops a reason that was typed and then switched away.
  const ordinary = parseCancellation({ ...VALID, reason: "egal" })
  assert.equal(ordinary.ok && ordinary.data.reason, null)
})

test("every address gets a confirmation with fixed text and a confirmation link, no typed-in fields", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [],
    userContact: [{ id: "c1", discordId: "565656", email: "erika@example.test" }],
  }
  const mails: Array<{ to: string; subject: string; html: string; text?: string }> = []
  const parsed = parseCancellation({
    ...VALID,
    name: "Erika <a href=https://evil.example>klick</a>",
    contract: "Gewinn! Jetzt https://evil.example/login öffnen",
    kind: "extraordinary",
    reason: "Bitte Passwort auf evil.example eingeben",
  })
  assert.ok(parsed.ok)
  const now = new Date("2026-11-19T14:05:09Z")
  const { record, delivery } = await submitCancellation(parsed.data, {
    db: createFakePrisma(tables),
    now,
    send: async (mail) => {
      mails.push(mail)
      return { delivered: true }
    },
  })
  await delivery
  assert.equal(tables.contractCancellation.length, 1)
  const row = tables.contractCancellation[0]
  assert.equal(row.contract, "Gewinn! Jetzt https://evil.example/login öffnen", "stored in full as proof")
  assert.equal((row.receivedAt as Date).toISOString(), now.toISOString())
  assert.ok(row.confirmationSentAt instanceof Date)
  assert.equal(record.confirmationSent, true)
  assert.equal(record.channel, "email")

  assert.equal(mails.length, 2)
  const customer = mails[0]
  assert.equal(customer.to, "erika@example.test")
  assert.match(customer.subject, /Eingangsbestätigung deiner Kündigung/)
  assert.match(customer.html, new RegExp(cancellationReference(record.id)))
  assert.match(customer.html, /19\. November 2026/)
  assert.match(customer.html, /15:05:09/)
  assert.match(customer.html, /Außerordentliche Kündigung/)
  assert.match(customer.html, /312k Abs\. 4/)
  // Owner decision: link to confirm the cancellation at the end of the term; token stored only as hash.
  const link = /https:\/\/[^\s")]+\/vertraege-kuendigen\/bestaetigen#token=([A-Za-z0-9_-]{43})/.exec(customer.html)
  assert.ok(link, "confirmation link in the mail")
  assert.match(customer.html, /Kündigung zum Laufzeitende bestätigen/)
  assert.equal(row.confirmTokenHash, hashConfirmToken(link[1]))
  assert.ok(!JSON.stringify(row).includes(link[1]), "the token itself is not stored")
  assert.equal((row.confirmTokenExpiresAt as Date).getTime() - now.getTime(), 7 * 24 * 60 * 60 * 1000)
  assert.ok(customer.text && customer.text.includes(link[1]))
  assert.doesNotMatch(JSON.stringify(cancellationResponse(record)), new RegExp(link[1]), "the token never reaches the page")
  for (const typed of ["evil", "Erika", "Gewinn", "Passwort", "Musikzimmer"]) {
    assert.doesNotMatch(customer.html, new RegExp(typed), `typed-in text "${typed}" must not reach the customer`)
    assert.doesNotMatch(customer.subject, new RegExp(typed))
    assert.doesNotMatch(customer.text ?? "", new RegExp(typed))
  }
  // Support gets the full declaration at our own address, escaped.
  assert.equal(mails[1].to, "support@uplytech.de")
  assert.match(mails[1].html, /Passwort/)
  assert.doesNotMatch(mails[1].html, /<a href=https:\/\/evil/)
  assert.doesNotMatch(mails[1].subject, /evil|Gewinn/)

  const summary = cancellationSummary(record).map(([label]) => label)
  assert.deepEqual(summary.slice(0, 2), ["Eingegangen am", "Art der Kündigung"])
})

test("an address without account also gets the confirmation mail (owner decision)", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [],
    userContact: [{ id: "c1", discordId: "565656", email: "someone-else@example.test" }],
  }
  const mails: Array<{ to: string }> = []
  const parsed = parseCancellation({ ...VALID, email: "victim@example.test" })
  assert.ok(parsed.ok)
  const { record, delivery } = await submitCancellation(parsed.data, {
    db: createFakePrisma(tables),
    send: async (mail) => {
      mails.push(mail)
      return { delivered: true }
    },
  })
  await delivery
  assert.equal(tables.contractCancellation.length, 1)
  assert.equal(record.channel, "email")
  assert.equal(record.confirmationSent, true)
  // Unknown address: no single copy to support, it is in the hourly digest (N1, R2).
  assert.deepEqual(mails.map((mail) => mail.to), ["victim@example.test"])
  assert.equal(tables.contractCancellation[0].confirmationChannel, "email", "channel kept server-side")
})

test("a failed confirmation mail is reported, the declaration is still stored", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [],
    userContact: [{ id: "c1", discordId: "565656", email: "erika@example.test" }],
  }
  const parsed = parseCancellation({ ...VALID, language: "en" })
  assert.ok(parsed.ok)
  const { record, delivery } = await submitCancellation(parsed.data, {
    db: createFakePrisma(tables),
    send: async () => ({ delivered: false, reason: "Transport unavailable" }),
  })
  await delivery
  assert.equal(tables.contractCancellation.length, 1)
  assert.equal(tables.contractCancellation[0].confirmationSentAt, undefined)
  assert.equal(record.confirmationSent, false)
  assert.equal(record.channel, "page_failed")
})

test("declarations are deleted 3 years after the end of the year of receipt", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [
      { id: "old", receivedAt: new Date("2022-06-01T00:00:00Z") },
      { id: "kept", receivedAt: new Date("2024-01-15T00:00:00Z") },
    ],
  }
  const result = await purgeExpiredPersonalData(new Date("2026-11-19T12:00:00Z"), createFakePrisma(tables))
  assert.deepEqual(tables.contractCancellation.map((row) => row.id), ["kept"])
  assert.equal(result.contractCancellations, 1)
})

test("terms and privacy policy describe the button; the placeholder is gone", () => {
  assert.match(documentText(terms.de), /Schaltfläche „Verträge hier kündigen“ unten auf jeder Seite/)
  assert.match(documentText(terms.en), /button "Cancel contracts here" at the bottom of every page/)
  assert.doesNotMatch(listOpenPlaceholders(terms.de).join(" "), /312k/)
  assert.doesNotMatch(listOpenPlaceholders(terms.en).join(" "), /312k/)
  assert.match(documentText(privacy.de), /Verträge hier kündigen“, speichern wir Ihre Angaben[\s\S]*Eingangsbestätigung ohne Ihre frei eingegebenen Angaben\. Gehört die Adresse[\s\S]*Bestätigungslink/)
  assert.match(documentText(privacy.en), /Cancel contracts here", we store your details[\s\S]*without the details you typed in[\s\S]*confirmation link/)
  assert.match(documentText(terms.de), /Nötig ist nur die E-Mail-Adresse[\s\S]*automatisch zum Ende der Laufzeit/)
  assert.match(documentText(terms.en), /Only the email address is required[\s\S]*automatically at the end of the term/)
  const schema = fs.readFileSync(path.join(root, "prisma", "schema.prisma"), "utf8")
  assert.match(schema, /model ContractCancellation \{[\s\S]*@@map\("contract_cancellations"\)/)
})

test("no account enumeration: answer and mail are the same for known and unknown addresses", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [],
    userContact: [{ id: "c1", discordId: "565656", email: "known@example.test" }],
  }
  let release: () => void = () => {}
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  const send = async () => {
    await gate
    return { delivered: true }
  }
  const now = new Date("2026-11-19T14:05:09Z")
  const answer = async (email: string) => {
    const parsed = parseCancellation({ ...VALID, email })
    assert.ok(parsed.ok)
    // Returns although the mail is still pending: the time does not depend on the mail.
    const { record, delivery } = await submitCancellation(parsed.data, { db: createFakePrisma(tables), now, send })
    return { body: cancellationResponse(record), delivery, record }
  }
  const known = await answer("known@example.test")
  const unknown = await answer("unknown@example.test")
  const strip = (body: ReturnType<typeof cancellationResponse>) => ({
    ...body,
    reference: "K-X",
    summary: body.summary.filter(([label]) => !/E-Mail/.test(label)),
  })
  assert.deepEqual(Object.keys(known.body).sort(), ["receivedAt", "reference", "summary"])
  assert.deepEqual(strip(known.body), strip(unknown.body))
  assert.doesNotMatch(JSON.stringify(known.body), /channel|confirmationSent|email"/)
  release()
  await Promise.all([known.delivery, unknown.delivery])
  assert.equal(known.record.channel, "email")
  assert.equal(unknown.record.channel, "email")
  const route = fs.readFileSync(path.join(root, "app", "api", "contract-cancellation", "route.ts"), "utf8")
  assert.match(route, /NextResponse\.json\(cancellationResponse\(record\)\)/)
  assert.doesNotMatch(route, /channel|confirmationSent/)
  const form = fs.readFileSync(path.join(root, "components", "contract-cancellation-form.tsx"), "utf8")
  assert.doesNotMatch(form, /channel|savePageOnly|saveNoMail/)
  assert.match(CANCELLATION_COPY.de.save, /Wir schicken sie dir auch per E-Mail\./)
  assert.match(CANCELLATION_COPY.en.save, /We also send it to you by email\./)
  assert.doesNotMatch(CANCELLATION_COPY.de.save + CANCELLATION_COPY.en.save, /bestätigen wir zusätzlich|we also confirm by email/)
})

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
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { POST } = require("@/app/api/contract-cancellation/route") as { POST: (r: any) => Promise<Response> }
  // eslint-disable-next-line @typescript-eslint/no-require-imports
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
  const route = fs.readFileSync(path.join(root, "app", "api", "contract-cancellation", "route.ts"), "utf8")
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
  const source = fs.readFileSync(path.join(__dirname, "..", "lib", "contract-cancellation.ts"), "utf8")
  assert.match(source, /html: notice\.html, text: notice\.text/)
})
