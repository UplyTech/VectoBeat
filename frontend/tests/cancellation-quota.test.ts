/**
 * Review round 2, N1: separate mail pools for known addresses, unknown
 * addresses and support copies; digest instead of single copies for
 * unknown or blocked requests; alarm when the customer pool is empty.
 * The first test is the PoC from the review (scratchpad/quota-poc.ts).
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createFakePrisma, type Row } from "./fake-prisma"
import { parseCancellation, sendSupportDigest, submitCancellation } from "@/lib/contract-cancellation"
import { createMemoryStore, LIMITS, useCancellationStore } from "@/lib/cancellation-rate-limit"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch
 
for (const mod of [require("node:https"), require("node:http")]) {
  mod.request = () => {
    throw new Error("network access is disabled in this test")
  }
}

const SUPPORT = "support@uplytech.de"

const setup = () => {
  // eslint-disable-next-line react-hooks/rules-of-hooks -- not a React hook
  useCancellationStore(createMemoryStore())
  const tables: Record<string, Row[]> = { contractCancellation: [], userContact: [] }
  const mails: Array<{ to: string; subject: string }> = []
  const send = async (mail: { to: string; subject: string }) => {
    mails.push(mail)
    return { delivered: true }
  }
  const declare = async (email: string, options: { matched: boolean; clientAllowed?: boolean }) => {
    const parsed = parseCancellation({ email, kind: "ordinary", endAt: "earliest", language: "de" })
    assert.ok(parsed.ok)
    const { record, delivery } = await submitCancellation(parsed.data, {
      db: createFakePrisma(tables),
      send,
      matchAddress: async () => options.matched,
      ...(options.clientAllowed === false ? { clientAllowed: false } : {}),
    })
    await delivery
    return record
  }
  return { tables, mails, declare }
}

test("PoC N1: 60 blocked requests with unknown addresses leave the customer mail and the support copy intact", async () => {
  const { mails, declare } = setup()
  for (let i = 0; i < 60; i += 1) await declare(`x${i}@example.invalid`, { matched: false, clientAllowed: false })
  const singleCopies = mails.filter((mail) => mail.to === SUPPORT && /^Kündigung eingegangen/.test(mail.subject)).length
  const digests = mails.filter((mail) => mail.to === SUPPORT && /^Kündigungen ohne Einzelkopie/.test(mail.subject)).length
  assert.equal(singleCopies, 0, "no single copies for blocked or unknown requests")
  assert.equal(digests, 0, "the digest runs only in the hourly job (R2)")
  mails.length = 0
  const record = await declare("kunde@example.org", { matched: true })
  assert.equal(record.channel, "email")
  assert.deepEqual(mails.map((mail) => mail.to).sort(), ["kunde@example.org", SUPPORT])
  useCancellationStore(null)
})

test("unknown addresses never use up the pool of known ones, and the support pool is separate", async () => {
  const { mails, declare } = setup()
  for (let i = 0; i < LIMITS.unknown.limit + 10; i += 1) await declare(`fremd${i}@example.invalid`, { matched: false })
  const unknownMails = mails.filter((mail) => mail.to.endsWith("@example.invalid")).length
  assert.equal(unknownMails, LIMITS.unknown.limit)
  mails.length = 0
  for (let i = 0; i < 5; i += 1) await declare(`kunde${i}@example.org`, { matched: true })
  assert.equal(mails.filter((mail) => mail.to.endsWith("@example.org")).length, 5)
  assert.equal(mails.filter((mail) => mail.to === SUPPORT && /^Kündigung eingegangen/.test(mail.subject)).length, 5)
  useCancellationStore(null)
})

test("the digest lists every declaration without single copy, once, and marks them; only the job sends it", async () => {
  const { tables, mails, declare } = setup()
  await declare("a@example.invalid", { matched: false })
  await declare("b@example.invalid", { matched: false })
  await declare("c@example.org", { matched: true, clientAllowed: false })
  assert.equal(mails.filter((mail) => /^Kündigungen ohne Einzelkopie/.test(mail.subject)).length, 0, "nothing on a declaration")
  assert.equal(tables.contractCancellation.filter((row) => row.supportNotifiedAt === null).length, 3)
  const digests: Array<{ subject: string; html: string }> = []
  const send = async (mail: { subject: string; html: string }) => (digests.push(mail), { delivered: true })
  const job = await sendSupportDigest({ db: createFakePrisma(tables), send: send as never, allowDigest: async () => true })
  assert.equal(job.sent, 3)
  assert.equal(digests[0].subject, "Kündigungen ohne Einzelkopie: 3")
  assert.equal(tables.contractCancellation.filter((row) => row.supportNotifiedAt === null).length, 0)
  assert.equal((await sendSupportDigest({ db: createFakePrisma(tables), send: async () => ({ delivered: true }), allowDigest: async () => true })).sent, 0)
  const source = fs.readFileSync(path.join(__dirname, "..", "lib", "contract-cancellation.ts"), "utf8")
  assert.equal((source.match(/await sendSupportDigest\(/g) ?? []).length, 0, "not called per declaration")
  assert.match(fs.readFileSync(path.join(__dirname, "..", "instrumentation.ts"), "utf8"), /startSupportDigest\(\)/)
  useCancellationStore(null)
})

test("review R2: a flood of blocked rows does not push real declarations out of the digest; index exists", async () => {
  const day = new Date("2026-11-20T08:00:00Z").getTime()
  const flood = Array.from({ length: 600 }, (_, i) => ({
    id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, receivedAt: new Date(day + i), kind: "ordinary",
    confirmationChannel: "page_limit", supportNotifiedAt: null, clientLimited: true,
  }))
  const real = { id: "11111111-1111-4111-8111-111111111111", receivedAt: new Date(day + 10_000), kind: "ordinary", confirmationChannel: "email", supportNotifiedAt: null, clientLimited: false }
  const tables: Record<string, Row[]> = { contractCancellation: [...flood, real] }
  const digests: Array<{ subject: string; html: string }> = []
  const send = async (mail: { subject: string; html: string }) => (digests.push(mail), { delivered: true })
  const result = await sendSupportDigest({ db: createFakePrisma(tables), send: send as never, allowDigest: async () => true })
  assert.equal(result.sent, 500)
  assert.equal(digests[0].subject, "Kündigungen ohne Einzelkopie: 500 von 601 offenen")
  assert.ok(digests[0].html.indexOf("K-111111111111") > -1, "the real declaration is in the first digest")
  assert.ok(digests[0].html.indexOf("K-111111111111") < digests[0].html.indexOf("K-000000000000"), "and listed first")
  assert.ok(tables.contractCancellation.find((row) => row.id === real.id)!.supportNotifiedAt instanceof Date)
  const schema = fs.readFileSync(path.join(__dirname, "..", "prisma", "schema.prisma"), "utf8")
  assert.match(schema, /@@index\(\[supportNotifiedAt, clientLimited, receivedAt\]/)
  const migration = fs.readFileSync(path.join(__dirname, "..", "prisma", "migrations", "20261120020000_cancellation-digest-index", "migration.sql"), "utf8")
  assert.match(migration, /CREATE INDEX `contract_cancellations_support_digest_idx` ON `contract_cancellations` \(`support_notified_at`, `client_limited`, `received_at`\)/)
})

test("empty customer pool: error log and at most one alarm mail per hour", async () => {
  const { mails, declare } = setup()
  const errors: unknown[] = []
  const original = console.error
  console.error = (...args: unknown[]) => {
    errors.push(args.join(" "))
  }
  try {
    for (let i = 0; i < LIMITS.global.limit + 3; i += 1) await declare(`kunde${i}@example.org`, { matched: true })
  } finally {
    console.error = original
  }
  assert.equal(mails.filter((mail) => mail.to.endsWith("@example.org")).length, LIMITS.global.limit)
  assert.equal(mails.filter((mail) => /Kontingent .* erschöpft/.test(mail.subject)).length, 1)
  assert.ok(errors.some((line) => /pool for customers is empty/.test(String(line))))
  useCancellationStore(null)
})

test("docs describe the Cloudflare rate limit rule for the cancellation routes", () => {
  const docs = fs.readFileSync(path.join(__dirname, "..", "..", "docs", "operations.md"), "utf8")
  assert.match(docs, /Cloudflare-Rate-Limit[\s\S]*\/api\/contract-cancellation/)
})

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
