/** What the tests "cancellation-confirm" share. */
import path from "node:path"
import https from "node:https"
import http from "node:http"
import { type Row } from "../fake-prisma"
import { type ConfirmStripe } from "@/lib/cancellation-confirm"
import { hashConfirmToken } from "@/lib/contract-cancellation"

const blocked = () => {
  throw new Error("network access is disabled in this test")
}
;

(https as unknown as Record<string, unknown>).request = blocked
;

(http as unknown as Record<string, unknown>).request = blocked
globalThis.fetch = (async () => blocked()) as typeof fetch
export const root = path.join(__dirname, "..", "..")
export const NOW = new Date("2026-11-20T10:00:00Z")
export const TOKEN = "A".repeat(43)
const DAY = 24 * 60 * 60 * 1000

export const declaration = (extra: Row = {}): Row => ({
  id: "0f0e0d0c-0b0a-4908-8706-050403020100",
  email: "kunde@example.test",
  language: "de",
  confirmTokenHash: hashConfirmToken(TOKEN),
  confirmTokenExpiresAt: new Date(NOW.getTime() + 6 * DAY),
  confirmedAt: null,
  ...extra,
})

export const sub = (id: string, status: string, extra: Record<string, unknown> = {}) =>
  ({
    id,
    status,
    schedule: null,
    cancel_at_period_end: false,
    metadata: { tierName: "Pro" },
    items: { data: [{ current_period_end: 1_798_000_000 }] },
    ...extra,
  }) as never

export const stripeStub = (customersByEmail: Record<string, string[]>, subsByCustomer: Record<string, unknown[]>) => {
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

export const mailbox = () => {
  const mails: Array<{ to: string; subject: string; html: string; text?: string }> = []
  return {
    mails,
    send: async (mail: { to: string; subject: string; html: string; text?: string }) => {
      mails.push(mail)
      return { delivered: true }
    },
  }
}
