/** What the tests "settings-access" share. */
import { NextRequest } from "next/server"
import { authenticator } from "../authenticator"
import { hashSessionToken } from "@/lib/session"
import { forgetSnapshot } from "@/lib/settings"
import { confirmSettings, type AccessDeps } from "@/lib/settings/access"
import { settingsForBot } from "@/lib/settings/for-bot"
import type { TeamGuard } from "@/lib/route-guards"
import { TeamError } from "@/lib/team/errors"
import { createFakePrisma, type Row } from "../fake-prisma"

const dbx = require("@/lib/db") as Record<string, unknown>
const prisma = require("@/lib/prisma") as Record<string, unknown>
export const KIM = "111111111111111111"
const SESSION = "session-token-of-kim"
export const SECRET = authenticator.generateSecret()
export const code = (wanted: string) => (error: unknown) => error instanceof TeamError && error.code === wanted

const world = (role = "admin", twoFactor = true) => {
  const tables: Record<string, Row[]> = {
    teamAudit: [],
    userSession: [{ discordId: KIM, sessionHash: hashSessionToken(SESSION), revokedAt: null, twoFactorFailedAttempts: 0, lastActive: new Date() }],
    userSecurity: [{ discordId: KIM, twoFactorEnabled: twoFactor, twoFactorSecret: twoFactor ? SECRET : null, twoFactorFailedAttempts: 0, twoFactorConsecutiveFailures: 0, twoFactorLockedUntil: null, twoFactorLastStep: null, twoFactorWindowStart: null, loginAlerts: false }],
  }
  const db = createFakePrisma(tables, { settingRevision: { createdAt: new Date() } }) as Record<string, any>
  const before = { resolveSessionState: dbx.resolveSessionState, getStoredUserProfile: dbx.getStoredUserProfile, getUserRole: dbx.getUserRole, verifyUserApiKey: dbx.verifyUserApiKey, client: prisma.getPrismaClient }
  dbx.resolveSessionState = async (_id: string, hash: string) => (tables.userSession.some((row) => row.sessionHash === hash && !row.revokedAt) ? "active" : null)
  dbx.getStoredUserProfile = async () => ({ displayName: "Kim", username: "kim", guilds: [] })
  dbx.getUserRole = async () => role
  dbx.verifyUserApiKey = (key: string) => key === "account-key"
  prisma.getPrismaClient = () => db
  const close = () => {
    const { client, ...rest } = before
    Object.assign(dbx, rest)
    prisma.getPrismaClient = client
    forgetSnapshot()
  }
  return { tables, db, close }
}

export const inside = async (role: string, twoFactor: boolean, work: (_at: ReturnType<typeof world>) => Promise<void>) => {
  const at = world(role, twoFactor)
  try {
    await work(at)
  } finally {
    at.close()
  }
}

export const ask = (method = "GET", headers: Record<string, string> = {}, token = SESSION) =>
  new NextRequest(new Request(`https://vectobeat.test/api/team/settings?discordId=${KIM}`, { method, headers: { authorization: `Bearer ${token}`, ...(method === "GET" ? {} : { "content-type": "application/json" }), ...headers } }))

export const free: Pick<AccessDeps, "limit"> = { limit: async () => true }
export const answerOf = async (result: { ok: true } | { ok: false; response: Response }) => (result.ok ? "in" : `${result.response.status} ${(await result.response.json()).error}`)

export const confirm = async (db: Record<string, any>, value: string, more: AccessDeps = {}) => {
  const response = await confirmSettings(ask("POST"), { code: value }, { ...free, db, ...more })
  return { status: response.status, body: await response.json() }
}

export const GUARD = { ok: true, discordId: KIM, user: null, sessionHash: "x", twoFactorPending: false, role: "admin", name: "Kim" } as unknown as TeamGuard

// ------------------------------------------------------------------ the bot
export const KEY = "a-key-between-bot-and-website-123"

export const fromBot = async (query = "", key = KEY, deps: Parameters<typeof settingsForBot>[1] = {}) => {
  const response = await settingsForBot(new NextRequest(`https://vectobeat.test/api/bot/settings${query}`, { headers: { authorization: `Bearer ${key}` } }), { limit: async () => true, ...deps })
  return { status: response.status, body: await response.json(), cache: response.headers.get("cache-control") }
}
