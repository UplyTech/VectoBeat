/**
 * Invoice and data export follow the language of the request. Amounts, names
 * and ids are the same in every language, and no text leaves the page.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import { NextRequest } from "next/server"
import { PDFPage } from "pdf-lib"

/* eslint-disable @typescript-eslint/no-require-imports */
const db = require("@/lib/db") as Record<string, unknown>
const auth = require("@/lib/auth") as Record<string, unknown>
const guards = require("@/lib/route-guards") as Record<string, unknown>
const { stripe } = require("@/lib/stripe") as { stripe: { subscriptions: Record<string, unknown> } }
const invoiceRoute = require("@/app/api/billing/invoice/route") as typeof import("@/app/api/billing/invoice/route")
const exportRoute = require("@/app/api/account/export/route") as typeof import("@/app/api/account/export/route")
/* eslint-enable @typescript-eslint/no-require-imports */

const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

type Drawn = { text: string; left: number; right: number }
let drawn: Drawn[]
const created = new Date("2026-12-24T18:30:00Z")

test.beforeEach(() => {
  drawn = []
  const drawText = PDFPage.prototype.drawText
  patch(PDFPage.prototype as unknown as Record<string, unknown>, "drawText", function (this: PDFPage, text: string, options: { x: number; size: number; font: { widthOfTextAtSize: (text: string, size: number) => number } }) {
    drawn.push({ text, left: options.x, right: options.x + options.font.widthOfTextAtSize(text, options.size) })
    return drawText.call(this, text, options as never)
  })
  patch(guards, "requireUser", async () => ({ ok: true, discordId: "1" }))
  patch(auth, "verifyRequestForUser", async () => ({ valid: true }))
  patch(db, "getUserContact", async () => ({ email: "ada@example.org", phone: null, stripeCustomerId: "cus_1" }))
  patch(db, "getStoredUserProfile", async () => ({ email: "ada@example.org", guilds: [{ id: "9", name: "Küche", isAdmin: false, hasBot: true }] }))
  patch(db, "getPool", () => null)
  patch(db, "getFullUserData", async () => ({
    profile: { discordId: "1", username: "ada", displayName: "Ada Übermut", lastSeen: created, guildCount: 1 },
    role: { role: "member" },
    contact: null,
    settings: { handle: "ada", bio: "Hallo" },
    preferences: { preferredLanguage: "de", addressStreet: "Musterstraße", addressCountry: "DE" },
    security: { twoFactorEnabled: true, loginAlerts: false, backupCodesRemaining: 5 },
    privacy: { profilePublic: true },
    notifications: { releaseNotes: true },
    botSettings: { defaultVolume: 80 },
    linkedAccounts: [{ provider: "github", handle: "ada", createdAt: created }],
    subscriptions: [{ tier: "pro", status: "active", monthlyPrice: 14.99, currentPeriodEnd: created }],
    userBackupCodes: [{ id: "abcd1234", createdAt: created, usedAt: null }],
    passwordHistory: [],
    serverSettings: [{ guildId: "9", createdAt: created, updatedAt: created }],
    sessions: [{ ipAddress: "127.0.0.1", location: "Kiel", lastActive: created }],
    loginEvents: [{ ipAddress: "127.0.0.1", location: "Kiel", createdAt: created }],
    blogComments: [{ postIdentifier: "post", body: "Schön", createdAt: created }],
    blogReactionVotes: [{ postIdentifier: "post", reaction: "up", createdAt: created }],
    supportThreads: [{ ticketId: "t1", body: "Kein Ton", createdAt: created }],
    successPodRequests: [{ summary: "Hilfe", status: "open", submittedAt: created }],
  }))
  patch(stripe.subscriptions, "retrieve", async () => ({
    id: "sub_1",
    currency: "eur",
    status: "active",
    customer: { id: "cus_1", name: "Ada Übermut", address: { line1: "Musterstraße 1", postal_code: "24103", city: "Kiel", country: "DE" }, email: "ada@example.org" },
    latest_invoice: {
      id: "in_42",
      created: created.getTime() / 1000,
      due_date: created.getTime() / 1000,
      currency: "eur",
      status: "paid",
      amount_subtotal: 125966,
      amount_tax: 23934,
      amount_paid: 149900,
      lines: { data: [{ description: null, quantity: 100, price: { unit_amount: 1499 }, amount: 149900 }] },
    },
  }))
})
test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

const get = async (route: { GET: (request: NextRequest) => Promise<Response> }, url: string, headers: Record<string, string> = {}) => {
  drawn = []
  const response = await route.GET(new NextRequest(`https://vectobeat.example${url}`, { headers }))
  assert.equal(response.status, 200)
  const bytes = Buffer.from(await response.arrayBuffer())
  assert.equal(bytes.subarray(0, 5).toString(), "%PDF-")
  if (process.env.PDF_OUT) fs.writeFileSync(`${process.env.PDF_OUT}-${url.replace(/\W+/g, "-")}.pdf`, bytes)
  for (const { text, left, right } of drawn) assert.ok(left >= 40 && right <= 595 - 40, `outside the margin: ${text} (${left} to ${right})`)
  return drawn.map((entry) => entry.text.replace(/\s/g, " "))
}

test("the invoice comes in German and English with the same amounts", async () => {
  const german = await get(invoiceRoute, "/api/billing/invoice?subscriptionId=sub_1&lang=de")
  for (const text of ["Rechnung", "BEZAHLT", "24.12.2026", "1.499,00 €", "239,34 €", "USt. (19,0 %)", "VectoBeat-Abo", "Gesamtbetrag"]) assert.ok(german.includes(text), text)
  const english = await get(invoiceRoute, "/api/billing/invoice?subscriptionId=sub_1", { cookie: "preferred_language=en", "accept-language": "de" })
  for (const text of ["Invoice", "PAID", "24/12/2026", "€1,499.00", "€239.34", "VAT (19.0 %)", "VectoBeat subscription", "Total amount"]) assert.ok(english.includes(text), text)
  for (const text of ["#42", "Ada Übermut", "Musterstraße 1", "24103 Kiel", "Tim Hauke · UplyTech"]) {
    assert.ok(german.includes(text) && english.includes(text), text)
  }
  assert.ok(german.every((text, index) => /\d/.test(text) === /\d/.test(english[index])), "same numbers in the same places")
})

test("the data export comes in German and English", async () => {
  const german = await get(exportRoute, "/api/account/export?discordId=1", { "accept-language": "de-DE,de;q=0.9" })
  for (const text of ["DATENEXPORT", "Benutzername:", "AKTIVE SITZUNGEN", "Zuletzt aktiv", "Ja", "Verantwortlicher:", "Seite 1", "Mitglied", "Unbenutzt"]) assert.ok(german.includes(text), text)
  assert.ok(german.some((text) => /^24\. Dez\. 2026, \d\d:\d\d$/.test(text)))
  const english = await get(exportRoute, "/api/account/export?discordId=1&lang=en", { "accept-language": "de" })
  for (const text of ["DATA EXPORT", "Username:", "ACTIVE SESSIONS", "Last active", "Yes", "Data controller:", "Page 1", "Member", "Unused"]) assert.ok(english.includes(text), text)
  assert.equal(german.length, english.length)
  for (const text of ["Ada Übermut", "14.99", "Küche"]) assert.ok(german.includes(text) && english.includes(text), text)
})
