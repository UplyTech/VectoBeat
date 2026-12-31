import type { SettingArea } from "./catalog"
import type { Env } from "./index"
import { reachable } from "./addresses"
import { deliverMail } from "../mailer"
import { connectTo, mailboxSetup } from "../team/mailbox"
import { sentrySetup } from "../team/sentry"
import { githubSetup, REPOSITORY } from "../team/github"
import { alarmSetup } from "../team/alarm"
import { postToCustomer } from "../telemetry-webhooks"
import { pick, type Words } from "../i18n/translate"

/**
 * The test buttons. Each one tries the values with the draft on top, so a mistake shows before it counts.
 * The answer is only a word: what a service says and what was sent to it stay here, also out of the log.
 */
export type Result = "ok" | "missing" | "refused" | "away" | "not_found" | "wrong" | "no_address"
export type Probe = { what: ProbeName; result: Result; /** Which one of several, e.g. the name of a music server. */ which?: string }
export type ProbeName = "smtp" | "imap" | "stripe" | "stripe_price" | "bot_token" | "extra_bots" | "guild" | "channel" | "lavalink" | "alert_channel" | "alert_mail" | "signin_webhook" | "twitch" | "lastfm" | "sentry" | "github_team" | "github_changelog" | "uplytech" | "uplytech_plans"
export const PROBED: readonly SettingArea[] = ["mail", "payments", "discord", "community", "music", "alerts", "connections", "tools", "uplytech"]

export type ProbeDeps = { env: Env; fetcher?: typeof fetch; ownEmail: string | null; language: "de" | "en"; mail?: typeof deliverMail; imap?: typeof connectTo; post?: typeof postToCustomer; mayReach?: typeof reachable }

const TIMEOUT_MS = 8000
const TEST_MAIL = {
  subject: { en: "VectoBeat: test mail", de: "VectoBeat: Testmail" },
  body: { en: "This mail comes from the settings in the Control Panel. The mail server works.", de: "Diese Mail kommt aus den Einstellungen im Control Panel. Der Mailserver funktioniert." },
  alarm: { en: "Test from the settings. Alarms arrive here.", de: "Test aus den Einstellungen. Alarme kommen hier an." },
} satisfies Record<string, Words>

const verdict = (status: number): Result => (status >= 200 && status < 300 ? "ok" : status === 401 || status === 403 ? "refused" : status === 404 ? "not_found" : status >= 500 || status === 429 ? "away" : "wrong")

const ask = async (deps: ProbeDeps, address: string, init: RequestInit = {}): Promise<Result> => {
  try {
    const response = await (deps.fetcher ?? fetch)(address, { ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(TIMEOUT_MS) })
    await response.body?.cancel().catch(() => undefined)
    return verdict(response.status)
  } catch {
    return "away"
  }
}

const bearer = (token: string) => ({ headers: { Authorization: `Bearer ${token}`, "User-Agent": "VectoBeat-Team" } })
const hostOf = (address: string) => new URL(address).hostname.replace(/^\[|\]$/g, "")
const may = (deps: ProbeDeps, host: string, ownNetwork: boolean) => (deps.mayReach ?? reachable)(host, ownNetwork)

const sendTestMail = async (deps: ProbeDeps, to: string, text: Words): Promise<Result> => {
  if (!deps.env.SMTP_HOST || !deps.env.SMTP_USER || !deps.env.SMTP_PASS) return "missing"
  if (!(await may(deps, deps.env.SMTP_HOST, true))) return "wrong"
  const words = pick(text, deps.language)
  try {
    await (deps.mail ?? deliverMail)(deps.env, { to, subject: pick(TEST_MAIL.subject, deps.language), text: words, html: `<p>${words}</p>` })
    return "ok"
  } catch (error) {
    return (error as { code?: string } | null)?.code === "EAUTH" ? "refused" : "away"
  }
}

const mail = async (deps: ProbeDeps): Promise<Probe[]> => {
  const smtp: Probe = { what: "smtp", result: deps.ownEmail ? await sendTestMail(deps, deps.ownEmail, TEST_MAIL.body) : "no_address" }
  const setup = mailboxSetup(deps.env)
  if (!setup.ready) return [smtp, { what: "imap", result: "missing" }]
  if (!(await may(deps, setup.host, true))) return [smtp, { what: "imap", result: "wrong" }]
  const client = await (deps.imap ?? connectTo)(setup)
  try {
    await client.connect()
    await client.logout().catch(() => undefined)
    return [smtp, { what: "imap", result: "ok" }]
  } catch (error) {
    client.close()
    return [smtp, { what: "imap", result: (error as { authenticationFailed?: boolean } | null)?.authenticationFailed ? "refused" : "away" }]
  }
}

/** Only reads: one price from the list, and whether the entered ones exist. */
const payments = async (deps: ProbeDeps): Promise<Probe[]> => {
  const key = deps.env.STRIPE_SECRET_KEY
  if (!key) return [{ what: "stripe", result: "missing" }]
  const first: Probe = { what: "stripe", result: await ask(deps, "https://api.stripe.com/v1/prices?limit=1", bearer(key)) }
  if (first.result !== "ok") return [first]
  const prices = (["STARTER_MONTHLY", "STARTER_YEARLY", "PRO_MONTHLY", "PRO_YEARLY"] as const).filter((name) => deps.env[`STRIPE_PRICE_${name}`]?.startsWith("price_"))
  return [first, ...(await Promise.all(prices.map(async (name): Promise<Probe> => ({ what: "stripe_price", which: name.toLowerCase().replace("_", " "), result: await ask(deps, `https://api.stripe.com/v1/prices/${encodeURIComponent(deps.env[`STRIPE_PRICE_${name}`]!)}`, bearer(key)) }))))]
}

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

const alerts = async (deps: ProbeDeps): Promise<Probe[]> => {
  const { webhook, email } = alarmSetup(deps.env)
  const text = pick(TEST_MAIL.alarm, deps.env.TEAM_ALERT_LANGUAGE === "en" ? "en" : "de")
  const body = JSON.stringify({ allowed_mentions: { parse: [] }, content: text })
  const json = { "Content-Type": "application/json" }
  const signIns = deps.env.SECURITY_ALERT_WEBHOOK_URL
  return [
    { what: "alert_channel", result: webhook ? await ask(deps, webhook, { method: "POST", headers: json, body }) : "missing" },
    { what: "alert_mail", result: email ? await sendTestMail(deps, email, TEST_MAIL.alarm) : "missing" },
    { what: "signin_webhook", result: signIns ? await (deps.post ?? postToCustomer)(signIns, body, json).then(verdict, () => "away" as const) : "missing" },
  ]
}

const connections = async (deps: ProbeDeps): Promise<Probe[]> => {
  const { TWITCH_CLIENT_ID: id, TWITCH_CLIENT_SECRET: secret, LASTFM_API_KEY: key, LASTFM_API_SECRET: own } = deps.env
  const twitch = id && secret ? await ask(deps, "https://id.twitch.tv/oauth2/token", { method: "POST", body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: "client_credentials" }) }) : "missing"
  return [
    // Twitch answers 400 to a client that does not exist.
    { what: "twitch", result: twitch === "wrong" ? "refused" : twitch },
    { what: "lastfm", result: key && own ? await ask(deps, "https://ws.audioscrobbler.com/2.0/", { method: "POST", body: new URLSearchParams({ method: "chart.gettopartists", api_key: key, limit: "1", format: "json" }) }) : "missing" },
  ]
}

const tools = async (deps: ProbeDeps): Promise<Probe[]> => {
  const [sentry, github] = [sentrySetup(deps.env), githubSetup(deps.env)]
  const projects = async (): Promise<Probe[]> => {
    if (!sentry.ready) return [{ what: "sentry", result: "missing" }]
    if (!(await may(deps, hostOf(sentry.base), false))) return [{ what: "sentry", result: "wrong" }]
    return Promise.all(sentry.projects.map(async (slug): Promise<Probe> => ({ what: "sentry", which: slug, result: await ask(deps, `${sentry.base}/api/0/projects/${encodeURIComponent(sentry.org)}/${encodeURIComponent(slug)}/`, bearer(sentry.token)) })))
  }
  const repository = deps.env.GITHUB_CHANGELOG_REPO || REPOSITORY
  return [
    ...(await projects()),
    { what: "github_team", result: github.ready ? await ask(deps, `https://api.github.com/repos/${REPOSITORY}`, bearer(github.token)) : "missing" },
    { what: "github_changelog", result: await ask(deps, `https://api.github.com/repos/${repository}/releases?per_page=1`, deps.env.GITHUB_TOKEN ? bearer(deps.env.GITHUB_TOKEN) : {}) },
  ]
}

const uplytech = async (deps: ProbeDeps): Promise<Probe[]> => {
  const { UPLYTECH_API_URL: address, UPLYTECH_API_KEY: key } = deps.env
  if (!address) return [{ what: "uplytech", result: "missing" }]
  if (!(await may(deps, hostOf(address), true))) return [{ what: "uplytech", result: "wrong" }]
  const base = address.replace(/\/+$/, "")
  const health: Probe = { what: "uplytech", result: await ask(deps, `${base}/api/v1/health`) }
  if (!key) return [health, { what: "uplytech_plans", result: "missing" }]
  return [health, { what: "uplytech_plans", result: await ask(deps, `${base}/api/v1/licenses/verify?product_slug=vectobeat&subject_type=discord_guild&subject_ref=100000`, bearer(key)) }]
}

const PROBES: Partial<Record<SettingArea, (_deps: ProbeDeps) => Promise<Probe[]>>> = { mail, payments, discord, community, music, alerts, connections, tools, uplytech }
export const probe = async (area: SettingArea, deps: ProbeDeps): Promise<Probe[]> => (await PROBES[area]?.(deps)) ?? []
