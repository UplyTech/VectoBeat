/**
 * Every mail exists in English and German and follows the recipient: stored
 * preference, then the language of the recipient's own request, then German.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "./fake-prisma"

/* eslint-disable @typescript-eslint/no-require-imports */
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const mailer = require("@/lib/mailer") as Record<string, unknown>
const { recipientLanguage, requestLanguage } = require("@/lib/email-language") as typeof import("@/lib/email-language")
const { renderMarkdownEmail } = require("@/lib/email-templates") as typeof import("@/lib/email-templates")
const mails = require("@/lib/email-notifications") as typeof import("@/lib/email-notifications")
const { requestNewsletterSubscription } = require("@/lib/newsletter") as typeof import("@/lib/newsletter")
/* eslint-enable @typescript-eslint/no-require-imports */

type Sent = { to: string; subject: string; preview: string; html: string }
const originals = { prisma: prismaModule.getPrismaClient, send: mailer.sendNotificationEmail }
let tables: Record<string, Row[]>
let sent: Sent[]

test.beforeEach(() => {
  sent = []
  tables = {
    userContact: [{ discordId: "1", email: "one@example.org" }, { discordId: "2", email: "two@example.org" }],
    userPreference: [{ discordId: "1", preferredLanguage: "en-GB" }, { discordId: "3", preferredLanguage: "xx" }],
    newsletterSubscriber: [],
  }
  prismaModule.getPrismaClient = () => createFakePrisma(tables)
  mailer.sendNotificationEmail = async (mail: Sent) => {
    sent.push(mail)
    return { delivered: true }
  }
})
test.after(() => {
  prismaModule.getPrismaClient = originals.prisma
  mailer.sendNotificationEmail = originals.send
})

const request = (headers: Record<string, string> = {}, query = "") => new NextRequest(`https://vectobeat.example/api${query}`, { headers })

test("the stored preference wins over the request, German is the last resort", async () => {
  const german = request({ "accept-language": "de-DE" })
  const english = request({ "accept-language": "en-US" })
  assert.equal(await recipientLanguage({ discordId: "1", request: german }), "en")
  assert.equal(await recipientLanguage({ email: "one@example.org" }), "en")
  assert.equal(await recipientLanguage({ discordId: "2", request: english }), "en", "no preference stored")
  assert.equal(await recipientLanguage({ discordId: "3", request: english }), "en", "an unknown language is no preference")
  assert.equal(await recipientLanguage({ email: "two@example.org" }), "de")
  assert.equal(await recipientLanguage({ email: "nobody@example.org" }), "de")
})

test("without a database the request decides", async () => {
  prismaModule.getPrismaClient = () => null
  assert.equal(await recipientLanguage({ discordId: "1", request: request({ "accept-language": "de" }) }), "de")
  prismaModule.getPrismaClient = () => {
    throw new Error("down")
  }
  assert.equal(await recipientLanguage({ discordId: "1", request: request({ "accept-language": "en" }) }), "en")
})

test("a download follows ?lang=, then the cookie, then the browser", () => {
  assert.equal(requestLanguage(request({ cookie: "preferred_language=de" }, "?lang=en")), "en")
  assert.equal(requestLanguage(request({ cookie: "preferred_language=de", "accept-language": "en" }, "?lang=xx")), "de")
  assert.equal(requestLanguage(request({ "accept-language": "en" })), "en")
  assert.equal(requestLanguage(request()), "de")
})

test("every mail differs between English and German and carries its language", async () => {
  const to = "a@example.org"
  const all = async (language: "en" | "de") => {
    sent = []
    await mails.sendWelcomeEmail({ to, name: "Ada", language })
    await mails.sendSecurityAlertEmail({ to, location: "Kiel", language })
    for (const kind of ["backoff", "hard-lock", "staff-unlock"] as const) await mails.sendTwoFactorAlertEmail({ to, kind, language })
    for (const event of ["created", "response", "status"] as const) {
      await mails.sendTicketEventEmail({ to, customerName: "Ada", ticketId: "t1", subject: "Ton", status: "resolved", event, responder: "Tim", language })
    }
    await mails.sendContactReplyEmail({ to, name: "Ada", message: "OK", language })
    await mails.sendNewsletterEmail({ to, subject: "News", markdown: "Hi", sample: true, language })
    await requestNewsletterSubscription(`${language}@example.org`, null, language)
    sent.push(mails.notificationSettingsMail({ to, notifications: { releaseNotes: true }, language }))
    for (const event of ["expired", "revoked", "enable", "disable", "mark_leak", "clear_leak"] as const) {
      sent.push({ to, ...mails.apiTokenMail({ event, label: "Bot", language }) })
    }
    return sent
  }
  const english = await all("en")
  const german = await all("de")
  assert.equal(english.length, 18)
  assert.equal(german.length, 18)
  english.forEach((mail, index) => {
    const other = german[index]
    assert.notEqual(mail.subject, other.subject)
    assert.match(mail.html, /<html lang="en">/)
    assert.match(other.html, /<html lang="de">/)
    assert.match(other.html, /Datenschutz/)
    for (const { subject, html } of [mail, other]) {
      assert.doesNotMatch(subject, /^\[|^VectoBeat:/)
      assert.doesNotMatch(html, /—|undefined|\{\}|\.\.\./)
    }
  })
  assert.ok(german.some((mail) => mail.html.includes("Gelöst")), "the ticket status is translated")
})

test("the frame follows the brand and survives blocked images", () => {
  const html = renderMarkdownEmail({ title: "T", markdown: "[Link](https://example.org)", button: { label: "Go", url: "https://example.org/?a=1&b=2" }, language: "en" })
  assert.match(html, /background:#0a0a0c;color:#f4f1f6/)
  assert.match(html, /max-width:600px/)
  assert.match(html, /background-color:#ff8a1e;background-image:linear-gradient\(100deg,#ff8a1e,#9d70ff\);border-radius:10px/)
  assert.match(html, /href="https:\/\/example\.org\/\?a=1&amp;b=2"[^>]*color:#1a0b02[^>]*>Go</)
  assert.match(html, /<img src="https:\/\/vectobeat\.uplytech\.de\/logo\.png" alt=""[^>]*\/>VectoBeat/)
  assert.match(html, /<a style="[^"]+" href="https:\/\/example\.org">Link/)
  assert.match(html, /\/terms\?lang=en/)
})
