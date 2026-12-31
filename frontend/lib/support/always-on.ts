import { notifySettingsChange } from "../bot-status"
import { clean, community, CommunityError, type Db } from "../community/core"
import { errand } from "../community/outbox"
import { paymentsEnabled } from "../payments"
import { audited, type TeamActor } from "../team/audit"
import { settingsEnv } from "../settings"

/**
 * The bot around the clock belongs to Starter. Until plans are sold, a free server can ask for
 * it and the team decides. On the day plans are sold, all of these end by themselves.
 */
type Env = Record<string, string | undefined>
type Deps = { db?: Db; env?: Env; tell?: (_guildId: string) => Promise<unknown> }

export const isAlwaysOn = async (guildId: string, { db = community(), env = settingsEnv() }: Deps = {}) =>
  !paymentsEnabled(env) && (await db.alwaysOnRequest.findUnique({ where: { guildId } }))?.state === "granted"

export const alwaysOnState = async (guildId: string, { db = community(), env = settingsEnv() }: Deps = {}) => {
  const row: Db | null = await db.alwaysOnRequest.findUnique({ where: { guildId } })
  return { offered: !paymentsEnabled(env), state: (row?.state ?? "none") as "none" | "waiting" | "granted" | "declined" }
}

export const askAlwaysOn = async (input: { discordId: string; guild: { id: string; name: string }; reason: unknown }, { db = community(), env = settingsEnv() }: Deps = {}) => {
  if (paymentsEnabled(env)) throw new CommunityError("on_sale", 409)
  const before: Db | null = await db.alwaysOnRequest.findUnique({ where: { guildId: input.guild.id } })
  if (before?.state === "granted") throw new CommunityError("already_granted", 409)
  const data = { guildName: input.guild.name.slice(0, 120), askedBy: input.discordId, reason: clean(input.reason, 500), state: "waiting", decidedBy: null, decidedAt: null }
  await db.alwaysOnRequest.upsert({ where: { guildId: input.guild.id }, update: data, create: { guildId: input.guild.id, ...data } })
}

export const listAlwaysOn = async ({ db = community(), env = settingsEnv() }: Deps = {}) => {
  const rows: Db[] = await db.alwaysOnRequest.findMany({ where: { state: { in: ["waiting", "granted"] } }, orderBy: { createdAt: "asc" }, take: 300 })
  return {
    ended: paymentsEnabled(env),
    requests: rows.map((row) => ({ guildId: row.guildId as string, server: row.guildName as string, reason: row.reason as string, granted: row.state === "granted", at: new Date(row.decidedAt ?? row.createdAt).toISOString() })),
  }
}
export type AlwaysOnList = Awaited<ReturnType<typeof listAlwaysOn>>

export const decideAlwaysOn = async (input: { actor: TeamActor; guildId: string; step: unknown }, { db = community(), tell = notifySettingsChange }: Deps = {}) => {
  const row: Db | null = await db.alwaysOnRequest.findUnique({ where: { guildId: input.guildId } })
  if (!row) throw new CommunityError("not_found", 404)
  if (input.step !== "grant" && input.step !== "decline") throw new CommunityError("nothing_to_change")
  const granted = input.step === "grant"
  await audited({ actor: input.actor, area: "people", action: granted ? "grant_always_on" : "decline_always_on", target: input.guildId }, async () => {
    await db.alwaysOnRequest.update({ where: { guildId: input.guildId }, data: { state: granted ? "granted" : "declined", decidedBy: input.actor.discordId, decidedAt: new Date() } })
    if (row.askedBy) await errand({ kind: "support-note", note: granted ? "always-on" : "always-off", userId: row.askedBy, server: row.guildName, path: `/control-panel?guild=${input.guildId}&view=sound` }, db)
  }, db as never)
  // The bot reads the settings again at once. If it does not answer, it does so within a few minutes by itself.
  await tell(input.guildId).catch(() => undefined)
}
