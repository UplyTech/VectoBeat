import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "./fake-prisma"
import { confirmCancellation } from "@/lib/cancellation-confirm"
import { parseCancellation, submitCancellation, cancellationResponse } from "@/lib/contract-cancellation"
import { allowMailTo, createMemoryStore, LIMITS, useCancellationStore } from "@/lib/cancellation-rate-limit"
import { sourceOf } from "./sources"
import { mailbox, NOW, declaration, stripeStub, sub, TOKEN } from "./support/cancellation-confirm"

test("only addresses of an account or Stripe customer get the link; page answer stays the same", async () => {
  useCancellationStore(createMemoryStore())
  const tables: Record<string, Row[]> = { contractCancellation: [], userContact: [] }
  const { mails, send } = mailbox()
  const run = async (email: string, matched: boolean) => {
    const parsed = parseCancellation({ email, language: "de" })
    assert.ok(parsed.ok)
    const { record, delivery } = await submitCancellation(parsed.data, {
      db: createFakePrisma(tables),
      send,
      now: NOW,
      matchAddress: async () => matched,
    })
    await delivery
    return { record, body: cancellationResponse(record) }
  }
  const known = await run("kunde@example.test", true)
  const unknown = await run("fremd@example.test", false)
  const linkIn = (to: string) => /bestaetigen#token=/.test(mails.find((mail) => mail.to === to)?.html ?? "")
  assert.equal(linkIn("kunde@example.test"), true)
  assert.equal(linkIn("fremd@example.test"), false, "unknown address: receipt without link")
  assert.match(mails.find((mail) => mail.to === "fremd@example.test")!.html, /Eingangsbestätigung nach § 312k Abs\. 4/)
  const rows = Object.fromEntries(tables.contractCancellation.map((row) => [row.email, row]))
  assert.ok(rows["kunde@example.test"].confirmTokenHash)
  assert.equal(rows["fremd@example.test"].confirmTokenHash, null, "unused token dropped")
  const strip = (body: ReturnType<typeof cancellationResponse>) => ({
    ...body,
    reference: "K-X",
    summary: body.summary.filter(([label]) => !/E-Mail/.test(label)),
  })
  assert.deepEqual(strip(known.body), strip(unknown.body))
  useCancellationStore(null)
})

test("mails to unknown addresses have their own smaller quota", async () => {
  useCancellationStore(createMemoryStore())
  const now = NOW.getTime()
  assert.ok(LIMITS.unknown.limit < LIMITS.global.limit)
  let unknownSent = 0
  for (let i = 0; i < LIMITS.unknown.limit + 5; i += 1) {
    if (await allowMailTo(`fremd${i}@example.test`, now, { known: false })) unknownSent += 1
  }
  assert.equal(unknownSent, LIMITS.unknown.limit)
  // Real customers still get their mails.
  assert.equal(await allowMailTo("kunde@example.test", now, { known: true }), true)
  let knownSent = 1
  for (let i = 0; i < LIMITS.global.limit + 5; i += 1) {
    if (await allowMailTo(`kunde${i}@example.test`, now)) knownSent += 1
  }
  assert.equal(knownSent, LIMITS.global.limit)
  useCancellationStore(null)
})

test("N2: an undelivered end-date mail is retried, then support gets its text and the page says so", async () => {
  const tables: Record<string, Row[]> = { contractCancellation: [declaration()], userContact: [], subscription: [] }
  const { client } = stripeStub({ "kunde@example.test": ["cus_1"] }, { cus_1: [sub("sub_1", "active")] })
  const attempts: string[] = []
  const support: Array<{ subject: string; html: string }> = []
  const send = async (mail: { to: string; subject: string; html: string }) => {
    attempts.push(mail.to)
    if (mail.to === "support@uplytech.de") {
      support.push(mail)
      return { delivered: true }
    }
    return { delivered: false, reason: "smtp down" }
  }
  const result = await confirmCancellation(TOKEN, { db: createFakePrisma(tables), stripe: client, send: send as never, now: NOW })
  assert.deepEqual(result, { status: "done", mail: "pending" })
  assert.equal(attempts.filter((to) => to === "kunde@example.test").length, 3, "three attempts")
  assert.equal(tables.contractCancellation[0].endMailSentAt ?? null, null)
  assert.match(support[0].subject, /^Mail fehlt! Kündigung bestätigt: K-/)
  assert.match(support[0].html, /NICHT zugestellt/)
  assert.match(support[0].html, /Pro: endet am/)

  // Second attempt succeeds: counted as sent.
  const again: Record<string, Row[]> = { contractCancellation: [declaration()], userContact: [], subscription: [] }
  let first = true
  const flaky = async (mail: { to: string }) => {
    if (mail.to === "kunde@example.test" && first) {
      first = false
      return { delivered: false }
    }
    return { delivered: true }
  }
  const stub = stripeStub({ "kunde@example.test": ["cus_1"] }, { cus_1: [sub("sub_1", "active")] })
  assert.deepEqual(await confirmCancellation(TOKEN, { db: createFakePrisma(again), stripe: stub.client, send: flaky as never, now: NOW }), { status: "done", mail: "sent" })

  const button = sourceOf("components", "cancellation-confirm-button.tsx")
  assert.match(button, /donePending/)
})

test("N3: a foreign schedule is not released and its subscription goes to support", async () => {
  const tables: Record<string, Row[]> = { contractCancellation: [declaration()], userContact: [], subscription: [] }
  const { client, calls } = stripeStub(
    { "kunde@example.test": ["cus_1"] },
    { cus_1: [sub("sub_own", "active", { schedule: "sub_sched_1" }), sub("sub_foreign", "active", { schedule: "sub_sched_foreign_9" })] },
  )
  const { mails, send } = mailbox()
  await confirmCancellation(TOKEN, { db: createFakePrisma(tables), stripe: client, send, now: NOW })
  assert.ok(calls.includes("release sub_sched_1"))
  assert.ok(!calls.some((call) => call.includes("sub_sched_foreign")), "foreign schedule untouched")
  assert.ok(!calls.some((call) => call.startsWith("update sub_foreign")), "not cancelled")
  assert.equal(tables.contractCancellation[0].cancelledSubscriptions, 1)
  const support = mails.find((mail) => mail.to === "support@uplytech.de")!
  assert.match(support.html, /sub_foreign \(fremder Schedule sub_sched_foreign_9, nicht gekündigt\)/)
})

test("N4: the token travels in the fragment; old query links are redirected without it", async () => {
  const { confirmLink } = await import("@/lib/contract-cancellation")
  const link = confirmLink(TOKEN, "en")
  assert.match(link, /\/vertraege-kuendigen\/bestaetigen\?lang=en#token=A{43}$/)
  assert.doesNotMatch(link.split("#")[0], /token/)
  const page = sourceOf("app", "vertraege-kuendigen", "bestaetigen", "page.tsx")
  assert.match(page, /redirect\(TOKEN_FORMAT\.test\(legacy\) \? `\$\{base\}#token=\$\{legacy\}` : base\)/)
  const button = sourceOf("components", "cancellation-confirm-button.tsx")
  assert.match(button, /window\.location\.hash/)
  assert.match(button, /history\.replaceState/)
  assert.doesNotMatch(button, /token: string; language/, "no token prop from the server")
})
