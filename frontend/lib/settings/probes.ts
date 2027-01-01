import type { SettingArea } from "./catalog"
import type { Env } from "./index"
import { ask, may, type ProbeDeps, type Probe } from "./probe-tools"
import { mail, payments, alerts, connections, tools, uplytech } from "./probe-services"

export type { Result, Probe, ProbeName, ProbeDeps } from "./probe-tools"

export const PROBED: readonly SettingArea[] = ["mail", "payments", "discord", "community", "music", "alerts", "connections", "tools", "uplytech"]

const DISCORD = "https://discord.com/api/v10"
const asBot = (token: string) => ({ headers: { Authorization: `Bot ${token}` } })

const discord = async (deps: ProbeDeps): Promise<Probe[]> => {
  const token = deps.env.DISCORD_TOKEN
  const extra = (deps.env.EXTRA_BOT_TOKENS ?? "").split(",").map((entry) => entry.trim()).filter(Boolean).slice(0, 10)
  return [
    { what: "bot_token", result: token ? await ask(deps, `${DISCORD}/users/@me`, asBot(token)) : "missing" },
    ...(await Promise.all(extra.map(async (entry, index): Promise<Probe> => ({ what: "extra_bots", which: String(index + 1), result: await ask(deps, `${DISCORD}/users/@me`, asBot(entry)) })))),
  ]
}

const community = async (deps: ProbeDeps): Promise<Probe[]> => {
  const { DISCORD_TOKEN: token, COMMUNITY_GUILD_ID: guild } = deps.env
  if (!token || !guild) return [{ what: "guild", result: "missing" }]
  const channels = (["FORUM", "IDEAS", "EVENTS", "BLOG"] as const).filter((name) => deps.env[`COMMUNITY_${name}_CHANNEL_ID`])
  return [
    { what: "guild", result: await ask(deps, `${DISCORD}/guilds/${encodeURIComponent(guild)}`, asBot(token)) },
    ...(await Promise.all(channels.map(async (name): Promise<Probe> => ({ what: "channel", which: name.toLowerCase(), result: await ask(deps, `${DISCORD}/channels/${encodeURIComponent(deps.env[`COMMUNITY_${name}_CHANNEL_ID`]!)}`, asBot(token)) })))),
  ]
}

type Node = { name?: unknown; host?: unknown; port?: unknown; password?: unknown; https?: unknown }

export const lavalinkNodes = (env: Env): Node[] => {
  try {
    if (env.LAVALINK_NODES) return (JSON.parse(env.LAVALINK_NODES) as Node[]).slice(0, 10)
  } catch {
    return []
  }
  return env.LAVALINK_PASSWORD ? [{ name: env.LAVALINK_NAME || "main", host: env.LAVALINK_HOST || "lavalink", port: env.LAVALINK_PORT || 2333, password: env.LAVALINK_PASSWORD, https: env.LAVALINK_HTTPS === "true" }] : []
}

const music = async (deps: ProbeDeps): Promise<Probe[]> => {
  const nodes = lavalinkNodes(deps.env)
  if (!nodes.length) return [{ what: "lavalink", result: "missing" }]
  return Promise.all(nodes.map(async (node, index): Promise<Probe> => {
    const which = String(node.name || index + 1).slice(0, 60)
    const [host, port] = [String(node.host ?? ""), Number(node.port ?? 2333)]
    if (!host || !Number.isInteger(port) || !(await may(deps, host, true))) return { what: "lavalink", which, result: "wrong" }
    const name = host.includes(":") && !host.startsWith("[") ? `[${host}]` : host
    return { what: "lavalink", which, result: await ask(deps, `${node.https ? "https" : "http"}://${name}:${port}/version`, { headers: { Authorization: String(node.password ?? "") } }) }
  }))
}

const PROBES: Partial<Record<SettingArea, (_deps: ProbeDeps) => Promise<Probe[]>>> = { mail, payments, discord, community, music, alerts, connections, tools, uplytech }
export const probe = async (area: SettingArea, deps: ProbeDeps): Promise<Probe[]> => (await PROBES[area]?.(deps)) ?? []
