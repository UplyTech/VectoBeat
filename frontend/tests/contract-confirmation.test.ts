/**
 * § 312f BGB: confirmation email after the contract is concluded, with terms
 * and withdrawal notice. Mail transport and Stripe are stubs; the network is
 * blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import path from "node:path"
import { CONFIRMATION_MARKER, buildContractConfirmation, legalPlainText, orderFromCheckout, sendContractConfirmation, prismaConfirmationClaims } from "@/lib/contract-confirmation"
import { type Row } from "./fake-prisma"
import type { NotificationEmailPayload } from "@/lib/mailer"
import { terms } from "@/lib/legal/terms"
import { withdrawal } from "@/lib/legal/withdrawal"
import { documentText, listOpenPlaceholders } from "@/lib/legal/types"
import { sourceOf } from "./sources"
import { session, subscription, claimDb } from "./support/contract-confirmation"

test("the confirmation carries the order details and both legal texts as attachments (DE)", () => {
  const order = orderFromCheckout(session(), subscription())
  assert.ok(order)
  const mail = buildContractConfirmation(order)
  assert.equal(mail.to, "kunde@example.test")
  assert.match(mail.subject, /Vertragsbestätigung: VectoBeat Pro/)
  assert.match(mail.html, /312f BGB/)
  assert.match(mail.html, /Musikzimmer/)
  assert.match(mail.html, /14,99/)
  assert.match(mail.html, /monatlich/)
  assert.match(mail.html, /Wertersatz/)
  assert.match(mail.html, /Verträge hier kündigen/)
  const names = (mail.attachments ?? []).map((file) => file.filename)
  assert.deepEqual(names, ["VectoBeat-AGB.txt", "VectoBeat-Widerrufsbelehrung.txt"])
  const [agb, notice] = mail.attachments ?? []
  assert.equal(agb.content, legalPlainText(terms.de))
  assert.equal(notice.content, legalPlainText(withdrawal.de))
  assert.match(notice.content, /Muster-Widerrufsformular/)
  assert.doesNotMatch(agb.content, /\*\*|\]\(/, "no inline markup left in the text file")
})

test("English orders get the English texts", () => {
  const order = orderFromCheckout(session({ locale: "en" }), subscription())
  assert.ok(order)
  const mail = buildContractConfirmation(order)
  assert.match(mail.subject, /Contract confirmation/)
  assert.deepEqual(
    (mail.attachments ?? []).map((file) => file.filename),
    ["VectoBeat-Terms.txt", "VectoBeat-Withdrawal-notice.txt"],
  )
  assert.equal(mail.attachments?.[0].content, legalPlainText(terms.en))
})

test("sent once per subscription and marked in Stripe; not marked when delivery fails", async () => {
  const sent: NotificationEmailPayload[] = []
  const marks: Array<[string, string]> = []
  const deps = {
    send: async (mail: NotificationEmailPayload) => {
      sent.push(mail)
      return { delivered: true }
    },
    markSent: async (id: string, at: string) => {
      marks.push([id, at])
    },
    claims: null,
  }
  assert.equal(await sendContractConfirmation(session(), subscription(), deps), "sent")
  assert.equal(sent.length, 1)
  assert.equal(marks[0][0], "sub_1")
  assert.equal(
    await sendContractConfirmation(session(), subscription({ [CONFIRMATION_MARKER]: marks[0][1] }), deps),
    "already_sent",
  )
  assert.equal(sent.length, 1)

  const failing = { ...deps, send: async () => ({ delivered: false, reason: "Transport unavailable" }) }
  await assert.rejects(sendContractConfirmation(session(), subscription(), failing), /not delivered: Transport unavailable/)
  assert.equal(marks.length, 1)
  assert.equal(
    await sendContractConfirmation(session({ customer_details: null, customer_email: null }), subscription(), deps),
    "no_email",
  )
})

test("the mail layer passes attachments on; the webhook sends after checkout; terms say so", () => {
  const root = path.join(__dirname, "..")
  const mailer = sourceOf("lib", "mailer.ts")
  assert.match(mailer, /attachments: payload\.attachments/)
  const webhook = sourceOf("lib", "stripe-checkout-duties.ts")
  const completed = webhook
  assert.match(completed, /sendContractConfirmation\(session, subscription/)
  assert.match(documentText(terms.de), /Vertragsbestätigung per E-Mail/)
  assert.match(documentText(terms.en), /contract confirmation by email/)
  assert.doesNotMatch(listOpenPlaceholders(terms.de).join(" "), /Bestätigungs-E-Mail/)
  assert.doesNotMatch(listOpenPlaceholders(terms.en).join(" "), /confirmation email/)
})

test("security review F11: two parallel deliveries send exactly one confirmation", async () => {
  const tables: Record<string, Row[]> = { contractConfirmation: [] }
  const claims = prismaConfirmationClaims(claimDb(tables))
  const sent: NotificationEmailPayload[] = []
  const deps = {
    claims,
    send: async (mail: NotificationEmailPayload) => {
      sent.push(mail)
      await new Promise((resolve) => setTimeout(resolve, 5))
      return { delivered: true }
    },
    markSent: async () => undefined,
  }
  const results = await Promise.all([
    sendContractConfirmation(session(), subscription(), deps),
    sendContractConfirmation(session(), subscription(), deps),
  ])
  assert.deepEqual(results.sort(), ["in_progress", "sent"])
  assert.equal(sent.length, 1)
  assert.ok(tables.contractConfirmation[0].sentAt instanceof Date)
  // A later delivery (Stripe metadata not yet updated) sees the row.
  assert.equal(await sendContractConfirmation(session(), subscription(), deps), "already_sent")
  assert.equal(sent.length, 1)
})
