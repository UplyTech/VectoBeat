/** What the tests "newsletter-double-opt-in" share. */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "../fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const mailer = require("@/lib/mailer") as Record<string, unknown>
export const newsletter = require("@/lib/newsletter") as typeof import("@/lib/newsletter")
export const notifications = require("@/lib/email-notifications") as typeof import("@/lib/email-notifications")
const subscribeRoute = require("@/app/api/newsletter/subscribe/route") as typeof import("@/app/api/newsletter/subscribe/route")
export const confirmRoute = require("@/app/api/newsletter/confirm/route") as typeof import("@/app/api/newsletter/confirm/route")
export const unsubscribeRoute = require("@/app/api/newsletter/unsubscribe/route") as typeof import("@/app/api/newsletter/unsubscribe/route")
type Sent = { to: string; subject: string; html: string; headers?: Record<string, string> }
export let tables: Record<string, Row[]>

/** What a test may change. */
export const state: { sent: Sent[] } = { sent: undefined as never }

const originals: Array<[Record<string, unknown>, string, unknown]> = []

const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

test.beforeEach(() => {
  tables = { newsletterSubscriber: [] }
  state.sent = []
  patch(prismaModule, "getPrismaClient", () => createFakePrisma(tables))
  patch(mailer, "sendNotificationEmail", async (payload: Sent) => {
    state.sent.push(payload)
    return { delivered: true }
  })
})

test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

export const linkFrom = (html: string, action: string) => {
  const match = html.match(new RegExp(`/newsletter\\?action=${action}&(?:amp;)?token=([A-Za-z0-9_-]+)`))
  assert.ok(match, `no ${action} link in mail`)
  return match![1]
}

export const subscribe = (body: unknown) =>
  subscribeRoute.POST(
    new NextRequest(new Request("https://vectobeat.example/api/newsletter/subscribe", { method: "POST", body: JSON.stringify(body) })),
  )

export const formPost = (url: string, fields: Record<string, string>) =>
  new NextRequest(
    new Request(url, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams(fields).toString(),
    }),
  )
