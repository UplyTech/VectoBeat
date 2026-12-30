/**
 * The switches under "Mails from us" decide about every mail that is not
 * needed: which mail belongs to which switch, and that the mailer asks.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import nodemailer from "nodemailer"
import * as prismaModule from "@/lib/prisma"
import { MAIL_TOPICS, mailAllowed } from "@/lib/mail-consent"
import { createFakePrisma, type Row } from "./fake-prisma"

const sent: Array<Record<string, unknown>> = []
process.env.SMTP_HOST = "mail.test"
process.env.SMTP_USER = "u"
process.env.SMTP_PASS = "p"
;(nodemailer as unknown as Record<string, unknown>).createTransport = () => ({ sendMail: async (mail: Record<string, unknown>) => void sent.push(mail) })
/* eslint-disable @typescript-eslint/no-require-imports -- after the settings above */
const { sendNotificationEmail } = require("@/lib/mailer") as typeof import("@/lib/mailer")
const mails = require("@/lib/email-notifications") as typeof import("@/lib/email-notifications")
/* eslint-enable @typescript-eslint/no-require-imports */

const tables: Record<string, Row[]> = {
  userContact: [{ discordId: "1", email: "off@example.org" }, { discordId: "2", email: "new@example.org" }],
  userNotification: [{ discordId: "1", releaseNotes: false, maintenanceAlerts: false, downtimeAlerts: false, securityNotifications: false, betaProgram: false, communityEvents: false, updatedAt: new Date("2026-12-01") }],
}
const db = createFakePrisma(tables)
;(prismaModule as unknown as Record<string, unknown>).getPrismaClient = () => db

const topics = Object.keys(MAIL_TOPICS) as Array<keyof typeof MAIL_TOPICS>

test("a switch that is off holds every mail of its topic back", async () => {
  for (const about of topics) {
    sent.length = 0
    assert.deepEqual(await sendNotificationEmail({ about, to: "Off@Example.org ", subject: "x", html: "x" }), { delivered: false, reason: "opted_out" }, about)
    assert.equal(sent.length, 0)
  }
})

test("without a choice the defaults of the account page count", async () => {
  for (const about of topics) {
    const { delivered } = await sendNotificationEmail({ about, to: "new@example.org", subject: "x", html: "x" })
    assert.equal(delivered, MAIL_TOPICS[about], about)
  }
  const page = fs.readFileSync(path.join(process.cwd(), "app/account/page.tsx"), "utf8")
  for (const about of topics) assert.match(page, new RegExp(`${about}: ${MAIL_TOPICS[about]},`), about)
})

test("needed mails come in any case", async () => {
  sent.length = 0
  await sendNotificationEmail({ about: "needed", to: "off@example.org", subject: "Invoice", html: "x" })
  await mails.sendTicketEventEmail({ to: "off@example.org", customerName: "Ada", ticketId: "t1", status: "open", event: "created", language: "en" })
  await mails.sendTwoFactorAlertEmail({ to: "off@example.org", kind: "staff-unlock", language: "en" })
  assert.equal(sent.length, 3)
})

test("newsletter and welcome ask the switch for new features; a newer sign-up counts more", async () => {
  sent.length = 0
  const news = { to: "off@example.org", subject: "News", markdown: "Hi", unsubscribeToken: "abcdefabcdefabcdef", language: "en" as const }
  assert.equal((await mails.sendNewsletterEmail({ ...news, askedAt: new Date("2026-11-01") })).delivered, false)
  assert.equal((await mails.sendWelcomeEmail({ to: news.to, name: "Ada", language: "en" })).delivered, false)
  assert.equal((await mails.sendNewsletterEmail({ ...news, askedAt: new Date("2026-12-02") })).delivered, true)
  assert.equal((await mails.sendNewsletterEmail({ ...news, to: "no-account@example.org" })).delivered, true, "no account, no switches")
  assert.equal(sent.length, 2)
})

test("if the switches cannot be read, nothing optional is sent", async () => {
  assert.equal(await mailAllowed("new@example.org", "releaseNotes", { db: null }), false)
  const broken = { userContact: { findMany: async () => Promise.reject(new Error("down")) }, userNotification: { findMany: async () => [] } }
  assert.equal(await mailAllowed("new@example.org", "releaseNotes", { db: broken }), false)
})

test("a mail that comes in any case has a reason to, and no way leads around the mailer", () => {
  // Contract, safety of the account, the answer to a request, a link that confirms an address, or a mail to ourselves.
  const needed = ["app/api/concierge/route.ts", "app/api/control-panel/api-tokens/route.ts", "app/api/success-pod/route.ts", "lib/cancellation-confirm.ts", "lib/contract-cancellation.ts", "lib/contract-confirmation.ts", "lib/email-notifications.ts", "lib/newsletter.ts", "lib/plan-notice.ts", "lib/team/alarm.ts"]
  const files = ["app", "lib"].flatMap((folder) => (fs.readdirSync(path.join(process.cwd(), folder), { recursive: true }) as string[]).filter((file) => /\.tsx?$/.test(file)).map((file) => `${folder}/${file.split(path.sep).join("/")}`))
  const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8")
  assert.deepEqual(files.filter((file) => /createTransport\(/.test(read(file))), ["lib/mailer.ts"])
  assert.deepEqual(files.filter((file) => file !== "lib/mailer.ts" && /about: [^\n]*"needed"/.test(read(file))).sort(), needed)
  assert.deepEqual(files.filter((file) => /about: "asked"/.test(read(file))).sort(), ["lib/community/mails.ts", "lib/plan-notice.ts"])
})

test("a mail that comes in any case has a reason to, and no way leads around the mailer", () => {
  // Contract, safety of the account, the answer to a request, a link that confirms an address, or a mail to ourselves.
  const needed = ["app/api/concierge/route.ts", "app/api/control-panel/api-tokens/route.ts", "app/api/success-pod/route.ts", "lib/cancellation-confirm.ts", "lib/contract-cancellation.ts", "lib/contract-confirmation.ts", "lib/email-notifications.ts", "lib/newsletter.ts", "lib/plan-notice.ts", "lib/team/alarm.ts"]
  const files = ["app", "lib"].flatMap((folder) => (fs.readdirSync(path.join(process.cwd(), folder), { recursive: true }) as string[]).filter((file) => /\.tsx?$/.test(file)).map((file) => `${folder}/${file.split(path.sep).join("/")}`))
  const read = (file: string) => fs.readFileSync(path.join(process.cwd(), file), "utf8")
  assert.deepEqual(files.filter((file) => /createTransport\(/.test(read(file))), ["lib/mailer.ts"])
  assert.deepEqual(files.filter((file) => file !== "lib/mailer.ts" && /about: [^\n]*"needed"/.test(read(file))).sort(), needed)
  assert.deepEqual(files.filter((file) => /about: "asked"/.test(read(file))).sort(), ["lib/community/mails.ts", "lib/plan-notice.ts"])
})

test("mails about changed switches and API keys belong to the switch for safety unless access is lost", () => {
  assert.equal(mails.notificationSettingsMail({ to: "a@example.org", notifications: {}, language: "en" }).about, "securityNotifications")
  const route = fs.readFileSync(path.join(process.cwd(), "app/api/control-panel/api-tokens/route.ts"), "utf8")
  assert.match(route, /"mark_leak" \? "needed" : "securityNotifications"/)
})
