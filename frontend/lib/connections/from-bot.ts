import { CommunityError, clean, community, isDiscordId, type Db } from "../community/core"
import { evenings, nextSong, wantedByDevices } from "../push/messages"
import { encryptJson } from "../encryption"
import { logError } from "../utils/error-handling"
import { songNames } from "./names"
import { KeyRefused, lastfmReady, lastfmScrobble, listenbrainzSubmit, twitchReady, twitchSay, type Net, type TwitchKeys } from "./services"
import { open, type PersonService } from "./store"
import { settingsEnv } from "../settings"

/** Who wants to hear from the bot. It asks for this list every few minutes and tells nothing about anybody else. */
export const wanted = async (db: Db = community()) => {
  const [people, servers, devices] = await Promise.all([
    db.userConnection.findMany({ where: { brokenAt: null } }),
    db.serverConnection.findMany({ where: { service: "twitch", brokenAt: null } }),
    wantedByDevices(db),
  ])
  return {
    listeners: [...new Set(people.map((row: Db) => row.discordId as string))],
    twitch: servers.filter((row: Db) => open<{ on?: boolean }>(row as never)?.on !== false).map((row: Db) => row.guildId as string),
    ...devices,
  }
}

type Deps = Net & { db?: Db; now?: () => Date }

const broken = (error: unknown) => (error instanceof KeyRefused ? { brokenAt: new Date() } : null)

/** Somebody has heard a song to its half or for four minutes. */
const heard = async (input: Db, { db = community(), now = () => new Date(), ...net }: Deps) => {
  const title = clean(input.title, 300)
  const seconds = Math.round(Number(input.duration) / 1000)
  const startedAt = Math.floor(Number(input.startedAt))
  const listeners = (Array.isArray(input.listeners) ? input.listeners : []).filter(isDiscordId).slice(0, 100)
  // Last.fm counts nothing shorter than 30 seconds, and nobody needs a song from the future.
  if (!title || !(seconds >= 30) || !(startedAt > 0) || startedAt > now().getTime() / 1000 + 60 || !listeners.length) return { sent: 0 }
  const uri = /^https?:\/\//.test(String(input.uri ?? "")) ? String(input.uri).slice(0, 500) : null
  const asked = String(input.requester ?? "")
  const song = { ...songNames({ title, author: clean(input.author, 200), source: clean(input.source, 40) || null }), seconds, startedAt, uri }
  const rows: Db[] = await db.userConnection.findMany({ where: { discordId: { in: listeners }, brokenAt: null } })
  const results = await Promise.all(
    rows.map(async (row) => {
      const key = open<{ key: string }>(row as never)?.key
      if (!key || (row.service === "lastfm" && !lastfmReady(net.env ?? settingsEnv()))) return false
      const submit: Record<PersonService, () => Promise<unknown>> = { lastfm: () => lastfmScrobble(key, { ...song, own: row.discordId === asked }, net), listenbrainz: () => listenbrainzSubmit(key, song, net) }
      try {
        await submit[row.service as PersonService]()
        await db.userConnection.updateMany({ where: { discordId: row.discordId, service: row.service }, data: { lastUsedAt: now() } })
        return true
      } catch (error) {
        const data = broken(error)
        if (data) await db.userConnection.updateMany({ where: { discordId: row.discordId, service: row.service }, data })
        else logError(`[VectoBeat] ${row.service} did not take a song:`, error)
        return false
      }
    }),
  )
  return { sent: results.filter(Boolean).length }
}

/** A new song has begun on a server that is connected with Twitch. */
const playing = async (input: Db, { db = community(), now = () => new Date(), ...net }: Deps) => {
  const guildId = String(input.guildId ?? "")
  const title = clean(input.title, 300)
  if (!isDiscordId(guildId) || !title || !twitchReady(net.env ?? settingsEnv())) return { sent: 0 }
  const row: Db | null = await db.serverConnection.findFirst({ where: { guildId, service: "twitch", brokenAt: null } })
  const stored = row && open<TwitchKeys & { on?: boolean; language?: string }>(row as never)
  if (!row || !stored || stored.on === false) return { sent: 0 }
  const { artist, track } = songNames({ title, author: clean(input.author, 200), source: clean(input.source, 40) || null })
  try {
    const renewed = await twitchSay(stored, `♪ ${artist} – ${track}`, net)
    await db.serverConnection.updateMany({ where: { guildId, service: "twitch" }, data: { lastUsedAt: now(), ...(renewed ? encryptJson({ ...stored, ...renewed }) : {}) } })
    return { sent: 1 }
  } catch (error) {
    const data = broken(error)
    if (data) await db.serverConnection.updateMany({ where: { guildId, service: "twitch" }, data })
    else logError("[VectoBeat] Twitch did not take a message:", error)
    return { sent: 0 }
  }
}

const EVENTS: Record<string, (_input: Db, _deps: Deps) => Promise<unknown>> = { heard, playing, next: nextSong, evening: evenings }

const AT_ONCE = 100

/** The bot collects for a few seconds and sends everything together. One event that fails does not stop the others. */
export const fromBot = async (input: unknown, deps: Deps = {}) => {
  const events = (input as { events?: unknown } | null)?.events
  if (!Array.isArray(events) || events.length > AT_ONCE) throw new CommunityError("invalid_events")
  const results = await Promise.allSettled(events.map(async (event: Db) => (Object.hasOwn(EVENTS, String(event?.kind)) ? EVENTS[event.kind](event, deps) : { sent: 0 })))
  for (const result of results) if (result.status === "rejected") logError("[VectoBeat] An event of the bot was lost:", result.reason)
  return { sent: results.reduce((sum, result) => sum + (result.status === "fulfilled" ? ((result.value as { sent: number }).sent ?? 0) : 0), 0) }
}
