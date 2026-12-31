/** Since API version 2025-03 Stripe keeps the running period on the item of a subscription, before that on the subscription itself. */
type Period = { current_period_start?: number | null; current_period_end?: number | null }

const read = (subscription: unknown, key: keyof Period): Date | null => {
  const source = subscription as (Period & { items?: { data?: Period[] } }) | null | undefined
  const seconds = source?.items?.data?.[0]?.[key] ?? source?.[key]
  return typeof seconds === "number" ? new Date(seconds * 1000) : null
}

export const periodStart = (subscription: unknown) => read(subscription, "current_period_start")
export const periodEnd = (subscription: unknown) => read(subscription, "current_period_end")
