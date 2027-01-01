/**
 * Issue #55 (Folgeauftrag): the newsletter uses double opt-in, every mail
 * carries an unsubscribe link, and only confirmed addresses get mail. The
 * database is an in-memory stand-in; mail and network are stubbed.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { subscribe, tables, state, linkFrom, confirmRoute, formPost, newsletter, notifications, unsubscribeRoute } from "./support/newsletter-double-opt-in"

test("sign-up stores a pending address and sends a confirmation mail", async () => {
  const response = await subscribe({ email: " Fan@Example.org ", name: "Fan" })
  assert.equal(response.status, 200)
  const [row] = tables.newsletterSubscriber
  assert.equal(row.email, "fan@example.org")
  assert.equal(row.confirmedAt ?? null, null)
  assert.ok(row.confirmationSentAt instanceof Date)
  assert.equal(state.sent.length, 1)
  assert.equal(state.sent[0].to, "fan@example.org")
  const token = linkFrom(state.sent[0].html, "confirm")
  // Only a hash of the confirmation token is stored.
  assert.notEqual(row.confirmTokenHash, token)
  assert.equal(JSON.stringify(row).includes(token), false)
})

test("the confirmation link confirms the address once", async () => {
  await subscribe({ email: "fan@example.org" })
  const token = linkFrom(state.sent[0].html, "confirm")
  const response = await confirmRoute.POST(formPost("https://vectobeat.example/api/newsletter/confirm", { token }))
  assert.equal(response.status, 303)
  assert.match(response.headers.get("location") ?? "", /\/newsletter\?status=confirmed$/)
  assert.ok(tables.newsletterSubscriber[0].confirmedAt instanceof Date)
  const again = await confirmRoute.POST(formPost("https://vectobeat.example/api/newsletter/confirm", { token }))
  assert.match(again.headers.get("location") ?? "", /status=invalid$/)
})

test("a wrong or expired confirmation token confirms nothing", async () => {
  await subscribe({ email: "fan@example.org" })
  const token = linkFrom(state.sent[0].html, "confirm")
  const wrong = await confirmRoute.POST(formPost("https://vectobeat.example/api/newsletter/confirm", { token: "nope" }))
  assert.match(wrong.headers.get("location") ?? "", /status=invalid$/)
  tables.newsletterSubscriber[0].confirmationSentAt = new Date(Date.now() - 31 * 86_400_000)
  const late = await confirmRoute.POST(formPost("https://vectobeat.example/api/newsletter/confirm", { token }))
  assert.match(late.headers.get("location") ?? "", /status=invalid$/)
  assert.equal(tables.newsletterSubscriber[0].confirmedAt ?? null, null)
})

test("a confirmed address gets no new confirmation mail and the answer does not tell", async () => {
  await subscribe({ email: "fan@example.org" })
  await newsletter.confirmNewsletterSubscription(linkFrom(state.sent[0].html, "confirm"))
  state.sent = []
  const response = await subscribe({ email: "fan@example.org" })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { success: true })
  assert.equal(state.sent.length, 0)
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
  const [mail] = state.sent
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
  assert.deepEqual(state.sent.map((mail) => mail.to), ["a@example.org"])
  assert.match(state.sent[0].html, /token=aaaaaaaaaaaaaaaaaaaaaaaa/)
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
  assert.equal(state.sent.length, 0)
})
