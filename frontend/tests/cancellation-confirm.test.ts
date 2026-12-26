/**
 * Owner decision 19.11.2026 and automatic review: the confirmation link ends
 * matching subscriptions at the end of the term. Fake Prisma and a Stripe
 * stub; the network is blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import https from "node:https"
import http from "node:http"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "./fake-prisma"
import { confirmCancellation, type ConfirmStripe } from "@/lib/cancellation-confirm"
import { hashConfirmToken, parseCancellation, submitCancellation, cancellationResponse } from "@/lib/contract-cancellation"
import { allowMailTo, createMemoryStore, LIMITS, useCancellationStore } from "@/lib/cancellation-rate-limit"
import { createConfirmHandler } from "@/app/api/contract-cancellation/confirm/route"

const blocked = () => {
  throw new Error("network access is disabled in this test")
}
;(https as unknown as Record<string, unknown>).request = blocked
;(http as unknown as Record<string, unknown>).request = blocked
globalThis.fetch = (async () => blocked()) as typeof fetch

const root = path.join(__dirname, "..")
const NOW = new Date("2026-11-20T10:00:00Z")
const TOKEN = "A".repeat(43)
const DAY = 24 * 60 * 60 * 1000

const declaration = (extra: Row = {}): Row => ({
  id: "0f0e0d0c-0b0a-4908-8706-050403020100",
  email: "kunde@example.test",
  language: "de",
  confirmTokenHash: hashConfirmToken(TOKEN),
  confirmTokenExpiresAt: new Date(NOW.getTime() + 6 * DAY),
  confirmedAt: null,
  ...extra,
})

const sub = (id: string, status: string, extra: Record<string, unknown> = {}) =>
  ({
    id,
    status,
    schedule: null,
    cancel_at_period_end: false,
    metadata: { tierName: "Pro" },
    items: { data: [{ current_period_end: 1_798_000_000 }] },
    ...extra,
  }) as never

const stripeStub = (customersByEmail: Record<string, string[]>, subsByCustomer: Record<string, unknown[]>) => {
  const calls: string[] = []
  const client: ConfirmStripe = {
    customers: {
      list: async ({ email }) => {
        calls.push(`customers.list ${email}`)
        return { data: (customersByEmail[email] ?? []).map((id) => ({ id })) }
      },
    },
    subscriptions: {
      list: async ({ customer }) => ({ data: (subsByCustomer[customer] ?? []) as never[] }),
      update: async (id, params) => {
        calls.push(`update ${id} ${JSON.stringify(params)}`)
        return {}
      },
    },
    subscriptionSchedules: {
      retrieve: async (id) => ({ id, metadata: id.startsWith("sub_sched_foreign") ? { owner: "support" } : ({ followUp: "monthly_after_first_year" } as Record<string, string>) }),
      release: async (id) => {
        calls.push(`release ${id}`)
        return {}
      },
    },
  }
  return { client, calls }
}

const mailbox = () => {
  const mails: Array<{ to: string; subject: string; html: string; text?: string }> = []
  return {
    mails,
    send: async (mail: { to: string; subject: string; html: string; text?: string }) => {
      mails.push(mail)
      return { delivered: true }
    },
  }
}

test("one click ends every matching active or trialing subscription at period end, by Stripe and account email", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [declaration()],
    userContact: [
      { discordId: "111111111111111111", email: "kunde@example.test", stripeCustomerId: "cus_account" },
      { discordId: "222222222222222222", email: "konto@example.test", stripeCustomerId: "cus_stripe" },
    ],
    subscription: [],
  }
  const { client, calls } = stripeStub(
    { "kunde@example.test": ["cus_stripe"] },
    {
      cus_stripe: [sub("sub_active", "active"), sub("sub_trial", "trialing"), sub("sub_old", "canceled"), sub("sub_due", "past_due")],
      cus_account: [sub("sub_yearly", "active", { schedule: "sub_sched_1" })],
    },
  )
  const { mails, send } = mailbox()
  const result = await confirmCancellation(TOKEN, { db: createFakePrisma(tables), stripe: client, send, now: NOW })
  assert.deepEqual(result, { status: "done", mail: "sent" })
  assert.ok(tables.contractCancellation[0].endMailSentAt instanceof Date)
  const updates = calls.filter((call) => call.startsWith("update")).sort()
  assert.deepEqual(updates, [
    'update sub_active {"cancel_at_period_end":true}',
    'update sub_trial {"cancel_at_period_end":true}',
    'update sub_yearly {"cancel_at_period_end":true}',
  ])
  // The yearly plan's follow-up schedule is released before the change.
  assert.ok(calls.indexOf("release sub_sched_1") < calls.indexOf('update sub_yearly {"cancel_at_period_end":true}'))
  assert.equal(tables.contractCancellation[0].cancelledSubscriptions, 3)
  assert.ok(tables.contractCancellation[0].confirmedAt instanceof Date)
  // End date to the address and to the different account address; support copy.
  assert.deepEqual(mails.map((mail) => mail.to).sort(), ["konto@example.test", "kunde@example.test", "support@uplytech.de"])
  const customer = mails.find((mail) => mail.to === "kunde@example.test")!
  assert.match(customer.subject, /Kündigung bestätigt: K-/)
  assert.equal((customer.text!.match(/Pro: endet am/g) ?? []).length, 3)
  assert.match(customer.text!, /12\. Dezember 2026|Dezember 2026|2026|2027/)
})

test("token: used once, expired and wrong tokens change nothing", async () => {
  const tables: Record<string, Row[]> = { contractCancellation: [declaration()], userContact: [], subscription: [] }
  const { client, calls } = stripeStub({ "kunde@example.test": ["cus_1"] }, { cus_1: [sub("sub_1", "active")] })
  const { send } = mailbox()
  const deps = { db: createFakePrisma(tables), stripe: client, send, now: NOW }
  assert.deepEqual(await confirmCancellation(TOKEN, deps), { status: "done", mail: "sent" })
  assert.deepEqual(await confirmCancellation(TOKEN, deps), { status: "gone" }, "second use")
  assert.deepEqual(await confirmCancellation("B".repeat(43), deps), { status: "invalid" }, "unknown token")
  assert.deepEqual(await confirmCancellation("short", deps), { status: "invalid" }, "malformed")
  assert.deepEqual(await confirmCancellation(undefined, deps), { status: "invalid" })
  assert.equal(calls.filter((call) => call.startsWith("update")).length, 1)

  const expired: Record<string, Row[]> = {
    contractCancellation: [declaration({ confirmTokenExpiresAt: new Date(NOW.getTime() - 1) })],
    userContact: [],
    subscription: [],
  }
  const later = stripeStub({ "kunde@example.test": ["cus_1"] }, { cus_1: [sub("sub_1", "active")] })
  assert.deepEqual(await confirmCancellation(TOKEN, { ...deps, db: createFakePrisma(expired), stripe: later.client }), { status: "gone" })
  assert.equal(later.calls.length, 0)
  assert.equal(expired.contractCancellation[0].confirmedAt, null)
})

test("no match: the same answer, a neutral mail, nothing cancelled", async () => {
  const tables: Record<string, Row[]> = { contractCancellation: [declaration()], userContact: [], subscription: [] }
  const { client, calls } = stripeStub({}, {})
  const { mails, send } = mailbox()
  assert.deepEqual(await confirmCancellation(TOKEN, { db: createFakePrisma(tables), stripe: client, send, now: NOW }), { status: "done", mail: "sent" })
  assert.equal(calls.filter((call) => call.startsWith("update")).length, 0)
  assert.equal(tables.contractCancellation[0].cancelledSubscriptions, 0)
  const customer = mails.find((mail) => mail.to === "kunde@example.test")!
  assert.match(customer.text!, /kein laufendes Abo automatisch gefunden/)
})

test("route: GET changes nothing, POST needs same-origin JSON, 403 for a wrong token, 410 for a used one", async () => {
  const page = fs.readFileSync(path.join(root, "app", "vertraege-kuendigen", "bestaetigen", "page.tsx"), "utf8")
  assert.doesNotMatch(page, /confirmCancellation|prisma|stripe|fetch\(/)
  assert.match(page, /referrer: "no-referrer"/)
  const button = fs.readFileSync(path.join(root, "components", "cancellation-confirm-button.tsx"), "utf8")
  assert.match(button, /onClick=\{confirm\}/)
  // The effect only reads the fragment; the only request is in confirm().
  const effect = /useEffect\(\(\) => \{([\s\S]*?)\n  \}, \[\]\)/.exec(button)
  assert.ok(effect, "fragment reader")
  assert.doesNotMatch(effect[1], /fetch|confirm\(/, "no automatic POST on page load")
  assert.equal((button.match(/fetch\(/g) ?? []).length, 1)
  const route = fs.readFileSync(path.join(root, "app", "api", "contract-cancellation", "confirm", "route.ts"), "utf8")
  assert.doesNotMatch(route, /export (async function|const) GET/)
  // Never behind the sales gate.
  for (const source of [route, fs.readFileSync(path.join(root, "lib", "cancellation-confirm.ts"), "utf8")]) {
    assert.doesNotMatch(source, /paymentsEnabled|paymentsDisabledResponse|portalAllowed/)
  }

  const seen: unknown[] = []
  const handler = createConfirmHandler(async (token) => {
    seen.push(token)
    return token === "used" ? { status: "gone" } : token === "good" ? { status: "done", mail: "pending" } : { status: "invalid" }
  })
  const post = (body: unknown, headers: Record<string, string> = { "content-type": "application/json", "sec-fetch-site": "same-origin" }) =>
    handler(new NextRequest(new Request("https://vectobeat.example/api/contract-cancellation/confirm", { method: "POST", headers, body: JSON.stringify(body) })))
  assert.equal((await post({ token: "good" }, { "content-type": "application/json", origin: "https://evil.example", "sec-fetch-site": "cross-site" })).status, 403)
  assert.equal((await post({ token: "good" }, { "content-type": "text/plain" })).status, 415)
  assert.deepEqual(seen, [], "nothing reached the confirmation")
  assert.equal((await post({ token: "wrong" })).status, 403)
  assert.equal((await post({ token: "used" })).status, 410)
  const ok = await post({ token: "good" })
  assert.equal(ok.status, 200)
  assert.deepEqual(await ok.json(), { status: "done", mail: "pending" })
})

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

  const button = fs.readFileSync(path.join(root, "components", "cancellation-confirm-button.tsx"), "utf8")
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
  const page = fs.readFileSync(path.join(root, "app", "vertraege-kuendigen", "bestaetigen", "page.tsx"), "utf8")
  assert.match(page, /redirect\(TOKEN_FORMAT\.test\(legacy\) \? `\$\{base\}#token=\$\{legacy\}` : base\)/)
  const button = fs.readFileSync(path.join(root, "components", "cancellation-confirm-button.tsx"), "utf8")
  assert.match(button, /window\.location\.hash/)
  assert.match(button, /history\.replaceState/)
  assert.doesNotMatch(button, /token: string; language/, "no token prop from the server")
})

test("N5: a Stripe customer of another account counts only with that account's verified address", async () => {
  const tables: Record<string, Row[]> = {
    contractCancellation: [declaration()],
    userContact: [
      { discordId: "333333333333333333", email: "kunde@example.test", stripeCustomerId: null },
      { discordId: "444444444444444444", email: "echte-adresse@example.test", stripeCustomerId: null },
    ],
    subscription: [],
  }
  const updates: string[] = []
  const client: ConfirmStripe = {
    customers: {
      list: async () => ({
        data: [
          { id: "cus_legacy", metadata: {} as Record<string, string> },
          { id: "cus_verified", metadata: { discordId: "333333333333333333" } },
          { id: "cus_other", metadata: { discordId: "444444444444444444" } },
        ],
      }),
    },
    subscriptions: {
      list: async ({ customer }) => ({ data: [sub(`sub_${customer}`, "active")] as never[] }),
      update: async (id) => {
        updates.push(id)
        return {}
      },
    },
    subscriptionSchedules: { retrieve: async (id) => ({ id }), release: async () => ({}) },
  }
  const { mails, send } = mailbox()
  await confirmCancellation(TOKEN, { db: createFakePrisma(tables), stripe: client, send, now: NOW })
  assert.deepEqual(updates.sort(), ["sub_cus_legacy", "sub_cus_verified"])
  const support = mails.find((mail) => mail.to === "support@uplytech.de")!
  assert.match(support.html, /cus_other \(Stripe-E-Mail ist nicht die verifizierte Konto-Adresse, nicht gekündigt\)/)
  const docs = fs.readFileSync(path.join(root, "..", "docs", "operations.md"), "utf8")
  assert.match(docs, /verifizierte Konto-Adresse/)
})
