/**
 * § 312k BGB: cancellation button "Verträge hier kündigen", reachable without
 * sign-in, confirmation page with the details of Abs. 3 and an email
 * confirmation (Abs. 4). Database and mail are stubs; the network is blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { createFakePrisma, type Row } from "./fake-prisma"
import { CANCELLATION_COPY, cancellationResponse, cancellationReference, hashConfirmToken, cancellationSummary, parseCancellation, submitCancellation } from "@/lib/contract-cancellation"
import { ContractCancellationForm } from "@/components/contract-cancellation-form"
import { LINKS } from "@/lib/site-links"
import { sourceOf } from "./sources"
import { VALID } from "./support/contract-cancellation"

test("the footer links the button on every page, labelled as § 312k requires (DE/EN)", () => {
  const footer = sourceOf("components", "footer.tsx")
  assert.match(footer, /<SmartLink link=\{LINKS\.cancelContracts\} className="btn /)
  assert.deepEqual(LINKS.cancelContracts.label, { en: "Cancel contracts here", de: "Verträge hier kündigen" })
  assert.equal(LINKS.cancelContracts.href, "/vertraege-kuendigen")
  assert.equal(CANCELLATION_COPY.de.title, "Verträge hier kündigen")
  assert.equal(CANCELLATION_COPY.en.title, "Cancel contracts here")
  assert.equal(CANCELLATION_COPY.de.submit, "Jetzt kündigen")
  assert.equal(CANCELLATION_COPY.en.submit, "Cancel now")
})

test("page and route need no sign-in", () => {
  const page = sourceOf("app", "vertraege-kuendigen", "page.tsx")
  const route = sourceOf("app", "api", "contract-cancellation", "route.ts")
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
  assert.match(en.replace(/<[^>]+>/g, ""), /Cancel contracts here/)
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
