/** What the tests "user-key-foreign-id-user-routes" share. */
import { NextRequest } from "next/server"
import * as db from "@/lib/db"
import { ATTACKER_KEY, ATTACKER, FOREIGN_GUILD } from "./user-key/shared"

export { PUBLIC_GETS, PUBLIC_WRITES, PUBLIC_ROUTES, PUBLIC_HANDLERS, GUILD_ROUTE_EXCEPTIONS, PUBLIC_PAGES } from "./user-key/lists"
export { METHODS, AUTH_CHECK_TEXT, AUTH_CHECK, ALL_ROUTES, source, ROUTES, GUILD_ROUTES, PAGES_ROUTES } from "./user-key/routes"
export { callPagesHandler } from "./user-key/pages"
export { ATTACKER } from "./user-key/shared"

export const VICTIM = "999999999999999999"
export const REFUSED = [400, 401, 403, 404, 405]

type Patchable = Record<string, unknown>
const dbExports = db as unknown as Patchable
const nextHeaders = require("next/headers") as Patchable
let cookieJar: Record<string, string> = {}

/** What a test may change. */
export const state: { victimIsAdmin: boolean } = { victimIsAdmin: true }

// Patched once, before any route module loads: handler factories capture
// their db functions at load time. This file runs in its own process.
dbExports.verifyUserApiKey = (key: string, id: string) => key === ATTACKER_KEY && id === ATTACKER

dbExports.getUserRole = async (id: string) => (state.victimIsAdmin && id === VICTIM ? "admin" : "member")

// Every guild has the top plan, so only the access check can refuse.
dbExports.getGuildSubscriptionTier = async () => "enterprise"

// Route handlers run outside a Next request scope here.
nextHeaders.cookies = async () => ({
  get: (name: string) => (name in cookieJar ? { name, value: cookieJar[name] } : undefined),
  getAll: () => Object.entries(cookieJar).map(([name, value]) => ({ name, value })),
  has: (name: string) => name in cookieJar,
})

export const load = (file: string) => {
   
  return require("@/" + file.replace(/\.ts$/, "")) as Record<string, (req: NextRequest, ctx: unknown) => Promise<Response>>
}

export const build = (file: string, method: string, discordId: string | null, withKey: boolean) => {
  cookieJar = discordId ? { discord_user_id: discordId, discord_id: discordId, discordId } : {}
  const query = discordId ? `?discordId=${discordId}&userId=${discordId}&guildId=${FOREIGN_GUILD}` : ""
  const multipart = file.includes("support-tickets/[id]")
  let body: BodyInit | undefined
  if (method !== "GET") {
    if (multipart) {
      const form = new FormData()
      form.set("message", "x")
      form.set("status", "accepted")
      body = form
    } else {
      body = JSON.stringify({
        discordId,
        userId: discordId,
        guildId: FOREIGN_GUILD,
        summary: "x",
        message: "x",
        name: "x",
      })
    }
  }
  const headers: Record<string, string> = { host: "vectobeat.example" }
  if (!multipart) headers["content-type"] = "application/json"
  if (withKey) headers.authorization = `Bearer ${ATTACKER_KEY}`
  if (discordId) headers.cookie = `discord_user_id=${discordId}`
  return new NextRequest(new Request(`https://vectobeat.example/api/x${query}`, { method, headers, body }))
}

// Drop generation timestamps so two reads of the same public data compare equal.
export const withoutTimestamps = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(withoutTimestamps)
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([key]) => key !== "updatedAt" && key !== "generatedAt" && key !== "recordedAt")
        .map(([key, entry]) => [key, withoutTimestamps(entry)]),
    )
  }
  return value
}

export const ctx = () => ({ params: Promise.resolve({ id: "x", guildId: FOREIGN_GUILD, slug: "x" }) })
