import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { buildContractConfirmation, sendContractConfirmation, prismaConfirmationClaims, CLAIM_STALE_MS } from "@/lib/contract-confirmation"
import { type Row } from "./fake-prisma"
import type { NotificationEmailPayload } from "@/lib/mailer"
import { sourceOf } from "./sources"
import { claimDb, session, subscription } from "./support/contract-confirmation"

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
  const duties = sourceOf("lib", "stripe-checkout-duties.ts")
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
  const mailer = sourceOf("lib", "mailer.ts")
  assert.match(mailer, /text: payload\.text \|\| payload\.preview \|\| ""/)
  const sql = fs.readFileSync(
    path.join(__dirname, "..", "prisma", "history", "20261119230000_contract-confirmation-claims", "migration.sql"),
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
