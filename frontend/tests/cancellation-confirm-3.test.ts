import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createFakePrisma, type Row } from "./fake-prisma"
import { confirmCancellation, type ConfirmStripe } from "@/lib/cancellation-confirm"
import { declaration, sub, mailbox, TOKEN, NOW, root } from "./support/cancellation-confirm"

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
