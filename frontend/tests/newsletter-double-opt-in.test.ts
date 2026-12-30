/**
 * Issue #55 (Folgeauftrag): the newsletter uses double opt-in, every mail
 * carries an unsubscribe link, and only confirmed addresses get mail. The
 * database is an in-memory stand-in; mail and network are stubbed.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "./fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

/* eslint-disable @typescript-eslint/no-require-imports */
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const mailer = require("@/lib/mailer") as Record<string, unknown>
const newsletter = require("@/lib/newsletter") as typeof import("@/lib/newsletter")
const notifications = require("@/lib/email-notifications") as typeof import("@/lib/email-notifications")
const subscribeRoute = require("@/app/api/newsletter/subscribe/route") as typeof import("@/app/api/newsletter/subscribe/route")
const confirmRoute = require("@/app/api/newsletter/confirm/route") as typeof import("@/app/api/newsletter/confirm/route")
const unsubscribeRoute = require("@/app/api/newsletter/unsubscribe/route") as typeof import("@/app/api/newsletter/unsubscribe/route")
/* eslint-enable @typescript-eslint/no-require-imports */

type Sent = { to: string; subject: string; html: string; headers?: Record<string, string> }
let tables: Record<string, Row[]>
let sent: Sent[]
const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

test.beforeEach(() => {
  tables = { newsletterSubscriber: [] }
  sent = []
  patch(prismaModule, "getPrismaClient", () => createFakePrisma(tables))
  patch(mailer, "sendNotificationEmail", async (payload: Sent) => {
    sent.push(payload)
    return { delivered: true }
  })
})
test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

const linkFrom = (html: string, action: string) => {
  const match = html.match(new RegExp(`/newsletter\\?action=${action}&(?:amp;)?token=([A-Za-z0-9_-]+)`))
  assert.ok(match, `no ${action} link in mail`)
  return match![1]
}

const subscribe = (body: unknown) =>
  subscribeRoute.POST(
    new NextRequest(new Request("https://vectobeat.example/api/newsletter/subscribe", { method: "POST", body: JSON.stringify(body) })),
  )

const formPost = (url: string, fields: Record<string, string>) =>
  new NextRequest(
    new Request(url, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    }),
  )

test("sign-up stores a pending address and sends a confirmation mail", async () => {
  const response = await subscribe({ email: " Fan@Example.org ", name: "Fan" })
  assert.equal(response.status, 200)
  const [row] = tables.newsletterSubscriber
  assert.equal(row.email, "fan@example.org")
  assert.equal(row.confirmedAt ?? null, null)
  assert.ok(row.confirmationSentAt instanceof Date)
  assert.equal(sent.length, 1)
  assert.equal(sent[0].to, "fan@example.org")
  const token = linkFrom(sent[0].html, "confirm")
  // Only a hash of the confirmation token is stored.
  assert.notEqual(row.confirmTokenHash, token)
  assert.equal(JSON.stringify(row).includes(token), false)
})

test("the confirmation link confirms the address once", async () => {
  await subscribe({ email: "fan@example.org" })
  const token = linkFrom(sent[0].html, "confirm")
  const response = await confirmRoute.POST(formPost("https://vectobeat.example/api/newsletter/confirm", { token }))
  assert.equal(response.status, 303)
  assert.match(response.headers.get("location") ?? "", /\/newsletter\?status=confirmed$/)
  assert.ok(tables.newsletterSubscriber[0].confirmedAt instanceof Date)
  const again = await confirmRoute.POST(formPost("https://vectobeat.example/api/newsletter/confirm", { token }))
  assert.match(again.headers.get("location") ?? "", /status=invalid$/)
})

test("a wrong or expired confirmation token confirms nothing", async () => {
  await subscribe({ email: "fan@example.org" })
  const token = linkFrom(sent[0].html, "confirm")
  const wrong = await confirmRoute.POST(formPost("https://vectobeat.example/api/newsletter/confirm", { token: "nope" }))
  assert.match(wrong.headers.get("location") ?? "", /status=invalid$/)
  tables.newsletterSubscriber[0].confirmationSentAt = new Date(Date.now() - 31 * 86_400_000)
  const late = await confirmRoute.POST(formPost("https://vectobeat.example/api/newsletter/confirm", { token }))
  assert.match(late.headers.get("location") ?? "", /status=invalid$/)
  assert.equal(tables.newsletterSubscriber[0].confirmedAt ?? null, null)
})

test("a confirmed address gets no new confirmation mail and the answer does not tell", async () => {
  await subscribe({ email: "fan@example.org" })
  await newsletter.confirmNewsletterSubscription(linkFrom(sent[0].html, "confirm"))
  sent = []
  const response = await subscribe({ email: "fan@example.org" })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { success: true })
  assert.equal(sent.length, 0)
})

test("only confirmed addresses are listed for sending", async () => {
  tables.newsletterSubscriber = [
    { id: "a", email: "a@example.org", name: null, confirmedAt: new Date(), unsubscribeToken: "aaaaaaaaaaaaaaaaaaaaaaaa", subscribedAt: new Date() },
    { id: "b", email: "b@example.org", name: null, confirmedAt: null, unsubscribeToken: "bbbbbbbbbbbbbbbbbbbbbbbb", subscribedAt: new Date() },
  ]
  const list = await newsletter.listConfirmedNewsletterSubscribers()
  assert.deepEqual(list.map((row) => row.email), ["a@example.org"])
})

test("every newsletter mail carries an unsubscribe link and List-Unsubscribe headers", async () => {
  await notifications.sendNewsletterEmail({ to: "a@example.org", subject: "News", markdown: "Hello", unsubscribeToken: "aaaaaaaaaaaaaaaaaaaaaaaa", language: "en" })
  const [mail] = sent
  assert.match(mail.html, /\/newsletter\?action=unsubscribe&(amp;)?token=aaaaaaaaaaaaaaaaaaaaaaaa/)
  assert.match(mail.headers?.["List-Unsubscribe"] ?? "", /^<https?:\/\/[^>]+\/api\/newsletter\/unsubscribe\?token=aaaaaaaaaaaaaaaaaaaaaaaa>/)
  assert.equal(mail.headers?.["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click")
})

test("the weekly mail about the blog goes to confirmed addresses only, each with its own link", async () => {
  tables.newsletterSubscriber = [
    { id: "a", email: "a@example.org", name: null, confirmedAt: new Date(), unsubscribeToken: "aaaaaaaaaaaaaaaaaaaaaaaa", subscribedAt: new Date() },
    { id: "b", email: "b@example.org", name: null, confirmedAt: null, unsubscribeToken: "bbbbbbbbbbbbbbbbbbbbbbbb", subscribedAt: new Date() },
  ]
  const news = [{ title: "Hi", slug: "hi", excerpt: "Short" }]
  const result = await notifications.sendWeeklyArticles({ en: news, de: news })
  assert.equal(result.targeted, 1)
  assert.deepEqual(sent.map((mail) => mail.to), ["a@example.org"])
  assert.match(sent[0].html, /token=aaaaaaaaaaaaaaaaaaaaaaaa/)
})

test("unsubscribe deletes the address: form post and RFC 8058 one-click", async () => {
  tables.newsletterSubscriber = [
    { id: "a", email: "a@example.org", confirmedAt: new Date(), unsubscribeToken: "aaaaaaaaaaaaaaaaaaaaaaaa" },
    { id: "b", email: "b@example.org", confirmedAt: new Date(), unsubscribeToken: "bbbbbbbbbbbbbbbbbbbbbbbb" },
  ]
  const form = await unsubscribeRoute.POST(formPost("https://vectobeat.example/api/newsletter/unsubscribe", { token: "aaaaaaaaaaaaaaaaaaaaaaaa" }))
  assert.equal(form.status, 303)
  assert.match(form.headers.get("location") ?? "", /status=unsubscribed$/)
  const oneClick = await unsubscribeRoute.POST(
    formPost("https://vectobeat.example/api/newsletter/unsubscribe?token=bbbbbbbbbbbbbbbbbbbbbbbb", { "List-Unsubscribe": "One-Click" }),
  )
  assert.equal(oneClick.status, 200)
  assert.deepEqual(tables.newsletterSubscriber, [])
})

test("an unknown unsubscribe token changes nothing", async () => {
  tables.newsletterSubscriber = [{ id: "a", email: "a@example.org", confirmedAt: new Date(), unsubscribeToken: "aaaaaaaaaaaaaaaaaaaaaaaa" }]
  const response = await unsubscribeRoute.POST(formPost("https://vectobeat.example/api/newsletter/unsubscribe", { token: "other" }))
  assert.match(response.headers.get("location") ?? "", /status=invalid$/)
  assert.equal(tables.newsletterSubscriber.length, 1)
})

test("the sign-up rejects an invalid address", async () => {
  const response = await subscribe({ email: "not-an-address" })
  assert.equal(response.status, 400)
  assert.equal(tables.newsletterSubscriber.length, 0)
  assert.equal(sent.length, 0)
})

test("M11: a migration deletes the sign-ups from before double opt-in and nothing else", async () => {
  const dir = path.join("prisma", "migrations")
  const name = fs.readdirSync(dir).find((entry) => entry.endsWith("_delete-newsletter-without-double-opt-in"))
  assert.ok(name, "no migration deletes the legacy sign-ups")
  assert.ok(name > "20261119160000", "must run after the double opt-in columns exist")
  const sql = fs
    .readFileSync(path.join(dir, name, "migration.sql"), "utf8")
    .split("\n")
    .filter((line) => !line.trim().startsWith("--"))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim()
  assert.equal(sql, "DELETE FROM `newsletter_subscribers` WHERE `confirmed_at` IS NULL AND `confirmation_sent_at` IS NULL;")
  // The same condition applied to the rows that exist after a deploy: only
  // the legacy row matches; confirmed and pending (mail sent) rows stay.
  await subscribe({ email: "pending@example.org" })
  tables.newsletterSubscriber.push(
    { id: "legacy", email: "old@example.org", confirmedAt: null, confirmationSentAt: null },
    { id: "confirmed", email: "fan@example.org", confirmedAt: new Date(), confirmationSentAt: new Date() },
  )
  const matches = tables.newsletterSubscriber.filter((row) => row.confirmedAt == null && row.confirmationSentAt == null)
  assert.deepEqual(matches.map((row) => row.id), ["legacy"])
  const pending = tables.newsletterSubscriber.find((row) => row.email === "pending@example.org")
  assert.ok(pending?.confirmationSentAt instanceof Date, "a new sign-up must never look like a legacy row")
})
