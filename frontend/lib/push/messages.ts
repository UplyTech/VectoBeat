import { clean, community, isDiscordId, type Db } from "../community/core"
import { may } from "../team/roles"
import { deliver, push, pushReady, type PushDeps } from "./send"
import { settingsEnv } from "../settings"

const MINUTE = 60
const servers = (row: Db) => String(row.guildIds ?? "").split(",").filter(Boolean)

/** For the bot: whose next song and whose evenings are worth reporting. */
export const wantedByDevices = async (db: Db = community(), env: PushDeps["env"] = settingsEnv()) => {
  if (!pushReady(env)) return { next: [], evenings: [] }
  const [next, evening]: Db[][] = await Promise.all([db.pushDevice.findMany({ where: { wantsNext: true } }), db.pushDevice.findMany({ where: { wantsEvening: true } })])
  return { next: [...new Set(next.map((row) => row.discordId as string))], evenings: [...new Set(evening.flatMap(servers))] }
}

/** The song somebody has asked for is the next one. */
export const nextSong = async (input: Db, deps: PushDeps = {}) => {
  const title = clean(input.title, 200)
  if (!isDiscordId(input.userId) || !isDiscordId(input.guildId) || !title) return { sent: 0 }
  const server = clean(input.server, 100)
  return {
    sent: await push("next", { discordId: input.userId }, {
      title: { en: "Your song is next", de: "Dein Lied ist als Nächstes dran" },
      body: { en: server ? `“${title}” on ${server}` : title, de: server ? `„${title}“ auf ${server}` : title },
      url: `/s/${input.guildId}`,
      tag: `next-${input.guildId}`,
      lives: 5 * MINUTE,
    }, deps),
  }
}

/** An evening from the schedule has begun. */
export const evenings = async (input: Db, deps: PushDeps = {}) => {
  const { guildId } = input
  if (!isDiscordId(guildId) || !pushReady(deps.env ?? settingsEnv())) return { sent: 0 }
  const db = deps.db ?? community()
  const rows: Db[] = (await db.pushDevice.findMany({ where: { wantsEvening: true } })).filter((row: Db) => servers(row).includes(guildId))
  const [playlist, channel, server] = [clean(input.playlist, 60), clean(input.channel, 100), clean(input.server, 100)]
  return {
    sent: await deliver(rows, {
      title: { en: `It begins on ${server || "your server"}`, de: `Es geht los auf ${server || "deinem Server"}` },
      body: { en: [playlist, channel && `in ${channel}`].filter(Boolean).join(" ") || "The bot is there.", de: [playlist, channel && `in ${channel}`].filter(Boolean).join(" ") || "Der Bot ist da." },
      url: `/s/${guildId}`,
      tag: `evening-${guildId}`,
      lives: 30 * MINUTE,
    }, deps),
  }
}

/** The team has answered a ticket. The text itself stays out of the message, it could be on a locked screen. */
export const supportAnswered = async (ticketId: string, deps: PushDeps = {}) => {
  if (!pushReady(deps.env ?? settingsEnv())) return 0
  const db = deps.db ?? community()
  const entries: Db[] = await db.contactMessageThread.findMany({ where: { ticketId } })
  const ticket: Db | null = await db.contactMessage?.findUnique({ where: { id: ticketId } })
  const person = ticket?.discordId ?? entries.find((entry) => entry.authorId && !may(entry.role, "tickets", "change"))?.authorId
  if (!person) return 0
  return push("support", { discordId: person }, {
    title: { en: "Our support has answered", de: "Unser Support hat geantwortet" },
    body: { en: "Tap to read the answer.", de: "Tippe, um die Antwort zu lesen." },
    url: "/support-desk",
    tag: `support-${ticketId}`,
    lives: 24 * 60 * MINUTE,
  }, deps)
}

export const botAway = (deps: PushDeps = {}) =>
  push("bot", {}, {
    title: { en: "VectoBeat is offline", de: "VectoBeat ist offline" },
    body: { en: "We are looking into it. You hear from us when it is back.", de: "Wir sehen nach. Sobald er wieder da ist, sagen wir Bescheid." },
    url: "/status", tag: "bot", lives: 30 * MINUTE,
  }, deps)

export const botBack = (deps: PushDeps = {}) =>
  push("bot", {}, {
    title: { en: "VectoBeat is back", de: "VectoBeat ist wieder da" },
    body: { en: "The music can go on.", de: "Die Musik kann weitergehen." },
    url: "/status", tag: "bot", lives: 60 * MINUTE,
  }, deps)
