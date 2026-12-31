import { NextResponse } from "next/server"
import { getPrismaClient } from "../prisma"
import { logError } from "../utils/error-handling"

/** A refusal that the page can put into words. */
export class CommunityError extends Error {
  constructor(public code: string, public status = 400) {
    super(code)
  }
}

 
export type Db = Record<string, any>

/** The database, or an error that says that it is away. */
export const community = (): Db => {
  const client = getPrismaClient()
  if (!client) throw new CommunityError("no_database", 503)
  return client as unknown as Db
}

/** Runs the work of a route and turns refusals into answers. */
export const answer = async (work: () => Promise<unknown>) => {
  try {
    return NextResponse.json((await work()) ?? { ok: true }, { headers: { "Cache-Control": "no-store" } })
  } catch (error) {
    if (error instanceof CommunityError) return NextResponse.json({ error: error.code }, { status: error.status })
    logError("[VectoBeat] Community request failed:", error)
    return NextResponse.json({ error: "failed" }, { status: 500 })
  }
}

/** Pages show an empty state instead of an error when the database is away. */
export const orEmpty = async <T>(work: Promise<T>, empty: T): Promise<T> => {
  try {
    return await work
  } catch (error) {
    if (!(error instanceof CommunityError)) logError("[VectoBeat] Community data not loaded:", error)
    return empty
  }
}

/** A text from a form: trimmed, without control characters, cut to its length. */
export const clean = (value: unknown, limit: number) =>
   
  typeof value === "string" ? value.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, limit) : ""

export const isDiscordId = (value: unknown): value is string => typeof value === "string" && /^\d{5,20}$/.test(value)

// Loaded on the first request, because the module opens a connection to Redis.
const withinLimit = (key: string, cost = 5) => import("../rate-limit").then(({ apiRateLimiter }) => apiRateLimiter.consume(key, cost)).then(() => true, () => false)

/** Twenty changes per person and minute. */
export const slowDown = async (discordId: string) => {
  if (!(await withinLimit(`community:${discordId}`))) throw new CommunityError("too_many_requests", 429)
}

/** Five messages per address and minute, for forms without sign-in. */
export const mayWriteFrom = (address: string) => withinLimit(`form:${address}`, 20)

export const isDuplicate = (error: unknown) => (error as { code?: unknown } | null)?.code === "P2002"
