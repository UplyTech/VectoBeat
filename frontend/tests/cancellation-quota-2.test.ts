import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "./fake-prisma"
import { parseCancellation, submitCancellation } from "@/lib/contract-cancellation"
import { createMemoryStore, LIMITS, useCancellationStore } from "@/lib/cancellation-rate-limit"
import { setup } from "./support/cancellation-quota"

test("review N7d: above the hourly store cap the declaration is stored compactly, without mail, same answer", async () => {
  const { cancellationResponse } = await import("@/lib/contract-cancellation")
  useCancellationStore(createMemoryStore())
  const tables: Record<string, Row[]> = { contractCancellation: [], userContact: [] }
  const mails: string[] = []
  const send = async (mail: { to: string }) => {
    mails.push(mail.to)
    return { delivered: true }
  }
  const long = "x".repeat(900)
  const parsed = parseCancellation({ email: "kunde@example.org", name: "Erika", contract: long, kind: "extraordinary", reason: long, endAt: "earliest", language: "de" })
  assert.ok(parsed.ok)
  const errors: unknown[] = []
  const original = console.error
  console.error = (...args: unknown[]) => errors.push(args.join(" "))
  let over
  let normal
  try {
    over = await submitCancellation(parsed.data, { db: createFakePrisma(tables), send, clientAllowed: false, allowStore: async () => false, allowStoreAlarm: async () => false, matchAddress: async () => true })
    await over.delivery
    normal = await submitCancellation(parsed.data, { db: createFakePrisma(tables), send, allowStore: async () => true, matchAddress: async () => true, allowDigest: async () => false })
    await normal.delivery
  } finally {
    console.error = original
  }
  const compact = tables.contractCancellation[0]
  assert.equal(compact.email, "kunde@example.org")
  assert.equal(String(compact.contract).length, 200)
  assert.equal(String(compact.reason).length, 200)
  assert.equal(compact.confirmTokenHash ?? null, null, "no link")
  assert.equal(compact.confirmationChannel, "page_limit")
  assert.equal(compact.supportNotifiedAt, null, "support sees it in the digest")
  assert.ok(errors.some((line) => /store cap reached/.test(String(line))))
  assert.deepEqual(mails.filter((to) => to === "kunde@example.org").length, 1, "only the normal one got a mail")
  const strip = (body: ReturnType<typeof cancellationResponse>) => ({ ...body, reference: "K-X", receivedAt: "T" })
  assert.deepEqual(strip(cancellationResponse(over.record)), strip(cancellationResponse(normal.record)), "same answer")
  assert.equal(LIMITS.store.limit, 300)
  useCancellationStore(null)
})

test("PoC R1: 300 and more blocked requests never push a client under its limit into compact storage", async () => {
  const { mails, tables, declare } = setup()
  for (let i = 0; i < LIMITS.store.limit + 5; i += 1) await declare(`x${i}@example.invalid`, { matched: false, clientAllowed: false })
  const compact = tables.contractCancellation.filter((row) => !("confirmTokenHash" in row))
  assert.equal(compact.length, 5, "only the blocked requests above the cap are compact")
  assert.equal(mails.filter((mail) => /gesperrten Clients/.test(mail.subject)).length, 1, "one alarm per hour")
  mails.length = 0
  const record = await declare("kunde@example.org", { matched: true })
  const row = tables.contractCancellation.find((entry) => entry.id === record.id)!
  assert.equal(record.channel, "email")
  assert.ok(row.confirmTokenHash, "link stored")
  const customer = mails.find((mail) => mail.to === "kunde@example.org") as { html?: string } | undefined
  assert.ok(customer, "mail to the customer")
  assert.match(String(customer.html), /bestaetigen#token=/)
  useCancellationStore(null)
})
