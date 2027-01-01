/** What the tests "cancellation-quota" share. */
import assert from "node:assert/strict"
import { createFakePrisma, type Row } from "../fake-prisma"
import { parseCancellation, submitCancellation } from "@/lib/contract-cancellation"
import { createMemoryStore, useCancellationStore } from "@/lib/cancellation-rate-limit"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

for (const mod of [require("node:https"), require("node:http")]) {
  mod.request = () => {
    throw new Error("network access is disabled in this test")
  }
}

export const SUPPORT = "support@uplytech.de"

export const setup = () => {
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
