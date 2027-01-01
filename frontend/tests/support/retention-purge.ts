/** What the tests "retention-purge" share. */
import { type Row } from "../fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

export const NOW = new Date("2026-11-19T12:00:00Z")
export const daysAgo = (days: number) => new Date(NOW.getTime() - days * 86_400_000)

export const monthsAgo = (months: number, extraDays = 0) => {
  const date = new Date(NOW)
  date.setUTCMonth(date.getUTCMonth() - months)
  return new Date(date.getTime() - extraDays * 86_400_000)
}

export const ids = (rows: Row[] | undefined) => (rows ?? []).map((row) => row.id).sort()
