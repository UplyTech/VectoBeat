/** What the tests "contract-confirmation" share. */
import type Stripe from "stripe"
import { createFakePrisma, type Row } from "../fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

export const session = (extra: Record<string, unknown> = {}) =>
  ({
    id: "cs_1",
    created: 1_795_000_000,
    locale: "de",
    currency: "eur",
    customer_details: { email: "kunde@example.test", name: "Erika Muster" },
    metadata: {
      tierId: "pro",
      tierName: "Pro",
      billingCycle: "monthly",
      guildName: "Musikzimmer",
      ageConfirmedAt: "2026-11-19T10:00:00.000Z",
      earlyStartConfirmedAt: "2026-11-19T10:00:00.000Z",
    },
    ...extra,
  }) as unknown as Stripe.Checkout.Session

export const subscription = (metadata: Record<string, string> = {}) =>
  ({
    id: "sub_1",
    metadata,
    items: { data: [{ price: { unit_amount: 1499, currency: "eur", recurring: { interval: "month" } } }] },
  }) as unknown as Stripe.Subscription

/** Fake Prisma whose contractConfirmation.create enforces the primary key like MySQL. */
export const claimDb = (tables: Record<string, Row[]>) => {
  const model = createFakePrisma(tables).contractConfirmation
  return {
    contractConfirmation: {
      findUnique: model.findUnique,
      updateMany: model.updateMany,
      update: model.update,
      deleteMany: model.deleteMany,
      create: async (args: { data: Row }) => {
        if ((tables.contractConfirmation ?? []).some((row) => row.subscriptionId === args.data.subscriptionId)) {
          throw Object.assign(new Error("Unique constraint failed"), { code: "P2002" })
        }
        return model.create(args)
      },
    },
  }
}
