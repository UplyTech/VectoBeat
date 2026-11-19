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
  allowCancellationAttempt,
  cancellationReference,
  cancellationSummary,
  parseCancellation,
  resetCancellationRateLimit,
  submitCancellation,
} from "@/lib/contract-cancellation"
import { purgeExpiredPersonalData } from "@/lib/retention"
import { ContractCancellationForm } from "@/components/contract-cancellation-form"
import { terms } from "@/lib/legal/terms"
import { privacy } from "@/lib/legal/privacy"
import { documentText, listOpenPlaceholders } from "@/lib/legal/types"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

const root = path.join(__dirname, "..")
const VALID = {
  name: "Erika Muster",
  email: "Erika@Example.test",
  discordId: "565656",
  contract: "Pro für Server Musikzimmer",
  kind: "ordinary",
  endAt: "earliest",
  language: "de",
}

test("the footer links the button on every page, labelled as § 312k requires (DE/EN)", () => {
  const footer = fs.readFileSync(path.join(root, "components", "footer.tsx"), "utf8")
  assert.match(footer, /cancelContracts: "Verträge hier kündigen"/)
  assert.match(footer, /cancelContracts: "Cancel contracts here"/)
  assert.match(footer, /href: "\/vertraege-kuendigen"/)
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

test("the confirmation page asks for everything § 312k Abs. 3 lists", () => {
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

test("parsing requires name, email and contract, and a reason for an extraordinary cancellation", () => {
  assert.deepEqual(parseCancellation({ ...VALID, name: " " }), { ok: false, error: "name" })
  assert.deepEqual(parseCancellation({ ...VALID, email: "kein-at" }), { ok: false, error: "email" })
  assert.deepEqual(parseCancellation({ ...VALID, contract: "" }), { ok: false, error: "contract" })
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

test("a known address gets a confirmation with fixed text only, no typed-in fields", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [],
    userContact: [{ id: "c1", discordId: "565656", email: "erika@example.test" }],
  }
  const mails: Array<{ to: string; subject: string; html: string }> = []
  const parsed = parseCancellation({
    ...VALID,
    name: "Erika <a href=https://evil.example>klick</a>",
    contract: "Gewinn! Jetzt https://evil.example/login öffnen",
    kind: "extraordinary",
    reason: "Bitte Passwort auf evil.example eingeben",
  })
  assert.ok(parsed.ok)
  const now = new Date("2026-11-19T14:05:09Z")
  const record = await submitCancellation(parsed.data, {
    db: createFakePrisma(tables),
    now,
    send: async (mail) => {
      mails.push(mail)
      return { delivered: true }
    },
  })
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
  for (const typed of ["evil", "Erika", "Gewinn", "Passwort", "Musikzimmer"]) {
    assert.doesNotMatch(customer.html, new RegExp(typed), `typed-in text "${typed}" must not reach the customer`)
    assert.doesNotMatch(customer.subject, new RegExp(typed))
  }
  // Support gets the full declaration at our own address, escaped.
  assert.equal(mails[1].to, "support@uplytech.de")
  assert.match(mails[1].html, /Passwort/)
  assert.doesNotMatch(mails[1].html, /<a href=https:\/\/evil/)
  assert.doesNotMatch(mails[1].subject, /evil|Gewinn/)

  const summary = cancellationSummary(record).map(([label]) => label)
  assert.deepEqual(summary.slice(0, 2), ["Eingegangen am", "Art der Kündigung"])
})

test("an unknown address gets no mail; the page is the confirmation", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [],
    userContact: [{ id: "c1", discordId: "565656", email: "someone-else@example.test" }],
  }
  const mails: Array<{ to: string }> = []
  const parsed = parseCancellation({ ...VALID, email: "victim@example.test" })
  assert.ok(parsed.ok)
  const record = await submitCancellation(parsed.data, {
    db: createFakePrisma(tables),
    send: async (mail) => {
      mails.push(mail)
      return { delivered: true }
    },
  })
  assert.equal(tables.contractCancellation.length, 1)
  assert.equal(record.channel, "page_unknown_address")
  assert.equal(record.confirmationSent, false)
  assert.deepEqual(mails.map((mail) => mail.to), ["support@uplytech.de"])
  const html = fs.readFileSync(path.join(root, "components", "contract-cancellation-form.tsx"), "utf8")
  assert.match(html, /receipt\.reference/)
  assert.match(CANCELLATION_COPY.de.savePageOnly, /kennen wir kein Konto/)
  assert.match(CANCELLATION_COPY.en.savePageOnly, /know no account/)
})

test("a failed confirmation mail is reported, the declaration is still stored", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [],
    userContact: [{ id: "c1", discordId: "565656", email: "erika@example.test" }],
  }
  const parsed = parseCancellation({ ...VALID, language: "en" })
  assert.ok(parsed.ok)
  const record = await submitCancellation(parsed.data, {
    db: createFakePrisma(tables),
    send: async () => ({ delivered: false, reason: "Transport unavailable" }),
  })
  assert.equal(tables.contractCancellation.length, 1)
  assert.equal(tables.contractCancellation[0].confirmationSentAt, undefined)
  assert.equal(record.confirmationSent, false)
  assert.equal(record.channel, "page_failed")
})

test("the public route limits each client to 5 declarations in 10 minutes", () => {
  resetCancellationRateLimit()
  const start = 1_000_000
  for (let i = 0; i < 5; i += 1) assert.equal(allowCancellationAttempt("ip-a", start + i), true)
  assert.equal(allowCancellationAttempt("ip-a", start + 10), false)
  assert.equal(allowCancellationAttempt("ip-b", start + 10), true)
  assert.equal(allowCancellationAttempt("ip-a", start + 10 * 60 * 1000 + 10), true)
  resetCancellationRateLimit()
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
  assert.match(documentText(privacy.de), /Verträge hier kündigen“, speichern wir Ihre Angaben[\s\S]*Eingangsbestätigung ohne Ihre frei eingegebenen Angaben/)
  assert.match(documentText(privacy.en), /Cancel contracts here", we store your details[\s\S]*without the details you typed in/)
  const schema = fs.readFileSync(path.join(root, "prisma", "schema.prisma"), "utf8")
  assert.match(schema, /model ContractCancellation \{[\s\S]*@@map\("contract_cancellations"\)/)
})
