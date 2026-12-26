/**
 * § 312f BGB: confirmation email after the contract is concluded, with terms
 * and withdrawal notice. Mail transport and Stripe are stubs; the network is
 * blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import type Stripe from "stripe"
import {
  CONFIRMATION_MARKER,
  buildContractConfirmation,
  legalPlainText,
  orderFromCheckout,
  sendContractConfirmation,
  prismaConfirmationClaims,
  CLAIM_STALE_MS,
} from "@/lib/contract-confirmation"
import { createFakePrisma, type Row } from "./fake-prisma"
import type { NotificationEmailPayload } from "@/lib/mailer"
import { terms } from "@/lib/legal/terms"
import { withdrawal } from "@/lib/legal/withdrawal"
import { documentText, listOpenPlaceholders } from "@/lib/legal/types"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

const session = (extra: Record<string, unknown> = {}) =>
  ({
    id: "cs_1",
    created: 1_795_000_000,
    locale: "de",
    currency: "eur",
    customer_details: { email: "kunde@example.test", name: "Erika Muster" },
    metadata: {
      tierId: "pro",
      tierName: "Pro",
      billingCycle: "monthly",
      guildName: "Musikzimmer",
      ageConfirmedAt: "2026-11-19T10:00:00.000Z",
      earlyStartConfirmedAt: "2026-11-19T10:00:00.000Z",
    },
    ...extra,
  }) as unknown as Stripe.Checkout.Session

const subscription = (metadata: Record<string, string> = {}) =>
  ({
    id: "sub_1",
    metadata,
    items: { data: [{ price: { unit_amount: 1499, currency: "eur", recurring: { interval: "month" } } }] },
  }) as unknown as Stripe.Subscription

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
  const mailer = fs.readFileSync(path.join(root, "lib", "mailer.ts"), "utf8")
  assert.match(mailer, /attachments: payload\.attachments/)
  const webhook = fs.readFileSync(path.join(root, "lib", "stripe-checkout-duties.ts"), "utf8")
  const completed = webhook
  assert.match(completed, /sendContractConfirmation\(session, subscription/)
  assert.match(documentText(terms.de), /Vertragsbestätigung per E-Mail/)
  assert.match(documentText(terms.en), /contract confirmation by email/)
  assert.doesNotMatch(listOpenPlaceholders(terms.de).join(" "), /Bestätigungs-E-Mail/)
  assert.doesNotMatch(listOpenPlaceholders(terms.en).join(" "), /confirmation email/)
})

/** Fake Prisma whose contractConfirmation.create enforces the primary key like MySQL. */
const claimDb = (tables: Record<string, Row[]>) => {
  const model = createFakePrisma(tables).contractConfirmation
  return {
    contractConfirmation: {
      findUnique: model.findUnique,
      updateMany: model.updateMany,
      update: model.update,
      deleteMany: model.deleteMany,
      create: async (args: { data: Row }) => {
        if ((tables.contractConfirmation ?? []).some((row) => row.subscriptionId === args.data.subscriptionId)) {
          throw Object.assign(new Error("Unique constraint failed"), { code: "P2002" })
        }
        return model.create(args)
      },
    },
  }
}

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

test("security review F11: a failed send frees the claim and fails, so the retry sends", async () => {
  const tables: Record<string, Row[]> = { contractConfirmation: [] }
  const claims = prismaConfirmationClaims(claimDb(tables))
  const markSent = async () => undefined
  await assert.rejects(
    sendContractConfirmation(session(), subscription(), { claims, markSent, send: async () => ({ delivered: false, reason: "smtp down" }) }),
    /not delivered/,
  )
  assert.equal(tables.contractConfirmation.length, 0)
  const sent: NotificationEmailPayload[] = []
  const retry = await sendContractConfirmation(session(), subscription(), {
    claims,
    markSent,
    send: async (mail: NotificationEmailPayload) => {
      sent.push(mail)
      return { delivered: true }
    },
  })
  assert.equal(retry, "sent")
  assert.equal(sent.length, 1)

  // A claim left behind by a crashed process is taken over after CLAIM_STALE_MS.
  const stale: Record<string, Row[]> = {
    contractConfirmation: [{ subscriptionId: "sub_1", claimedAt: new Date(Date.now() - CLAIM_STALE_MS - 1000), sentAt: null }],
  }
  const takeover = await sendContractConfirmation(session(), subscription(), {
    claims: prismaConfirmationClaims(claimDb(stale)),
    markSent,
    send: async () => ({ delivered: true }),
  })
  assert.equal(takeover, "sent")

  // The webhook passes the error on (500, Stripe retries).
  const duties = fs.readFileSync(path.join(__dirname, "..", "lib", "stripe-checkout-duties.ts"), "utf8")
  assert.doesNotMatch(duties, /Could not send the contract confirmation/)
  assert.match(duties, /sendContractConfirmation\(session, subscription/)
  assert.match(duties, /if \(confirmation\.status === "rejected"\) throw confirmation\.reason/)
})

test("security review F11: the confirmation has a real text part", () => {
  const mail = buildContractConfirmation({
    language: "de",
    email: "kunde@example.test",
    name: "Erika_Muster",
    tierName: "Pro",
    billingCycle: "monthly",
    guildName: null,
    amount: 4.99,
    currency: "eur",
    orderedAt: new Date("2026-11-19T10:00:00Z"),
    ageConfirmedAt: null,
    earlyStartConfirmedAt: null,
  } as any)
  assert.ok(mail.text && mail.text.length > 300)
  assert.match(mail.text, /Hallo Erika_Muster,/)
  assert.match(mail.text, /- Plan: Pro/)
  assert.match(mail.text, /Widerrufsbelehrung/)
  assert.doesNotMatch(mail.text, /\*\*|\\_/)
  const mailer = fs.readFileSync(path.join(__dirname, "..", "lib", "mailer.ts"), "utf8")
  assert.match(mailer, /text: payload\.text \|\| payload\.preview \|\| ""/)
  const sql = fs.readFileSync(
    path.join(__dirname, "..", "prisma", "migrations", "20261119230000_contract-confirmation-claims", "migration.sql"),
    "utf8",
  )
  assert.match(sql, /PRIMARY KEY \(`subscription_id`\)/)
})

test("review N6: a failing markSent is retried and never fails the delivery", async () => {
  let failures = 2
  const marked: string[] = []
  const claims = {
    claim: async () => "claimed" as const,
    release: async () => undefined,
    markSent: async (id: string) => {
      if (failures > 0) {
        failures -= 1
        throw new Error("db down")
      }
      marked.push(id)
    },
  }
  const send = async () => ({ delivered: true })
  assert.equal(await sendContractConfirmation(session(), subscription(), { claims, markSent: async () => undefined, send }), "sent")
  assert.deepEqual(marked, ["sub_1"], "third attempt")

  const errors: unknown[] = []
  const original = console.error
  console.error = (...args: unknown[]) => errors.push(args)
  try {
    const broken = { ...claims, markSent: async () => { throw new Error("db down") } }
    assert.equal(await sendContractConfirmation(session(), subscription(), { claims: broken, markSent: async () => undefined, send }), "sent")
  } finally {
    console.error = original
  }
  assert.equal(errors.length, 1, "logged once after the last attempt")
})
