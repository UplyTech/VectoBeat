/** Tries mail, payments and other services. */
import { deliverMail } from "../mailer"
import { connectTo, mailboxSetup } from "../team/mailbox"
import { sentrySetup } from "../team/sentry"
import { githubSetup, REPOSITORY } from "../team/github"
import { alarmSetup } from "../team/alarm"
import { pick, type Words } from "../i18n/translate"
import { may, ask, bearer, hostOf, type ProbeDeps, type Result, type Probe } from "./probe-tools"

const TEST_MAIL = {
  subject: { en: "VectoBeat: test mail", de: "VectoBeat: Testmail" },
  body: { en: "This mail comes from the settings in the Control Panel. The mail server works.", de: "Diese Mail kommt aus den Einstellungen im Control Panel. Der Mailserver funktioniert." },
  alarm: { en: "Test from the settings. Alarms arrive here.", de: "Test aus den Einstellungen. Alarme kommen hier an." },
} satisfies Record<string, Words>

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

export const mail = async (deps: ProbeDeps): Promise<Probe[]> => {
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
export const payments = async (deps: ProbeDeps): Promise<Probe[]> => {
  const key = deps.env.STRIPE_SECRET_KEY
  if (!key) return [{ what: "stripe", result: "missing" }]
  const first: Probe = { what: "stripe", result: await ask(deps, "https://api.stripe.com/v1/prices?limit=1", bearer(key)) }
  if (first.result !== "ok") return [first]
  const prices = (["STARTER_MONTHLY", "STARTER_YEARLY", "PRO_MONTHLY", "PRO_YEARLY"] as const).filter((name) => deps.env[`STRIPE_PRICE_${name}`]?.startsWith("price_"))
  return [first, ...(await Promise.all(prices.map(async (name): Promise<Probe> => ({ what: "stripe_price", which: name.toLowerCase().replace("_", " "), result: await ask(deps, `https://api.stripe.com/v1/prices/${encodeURIComponent(deps.env[`STRIPE_PRICE_${name}`]!)}`, bearer(key)) }))))]
}

export const alerts = async (deps: ProbeDeps): Promise<Probe[]> => {
  const { webhook, email } = alarmSetup(deps.env)
  const text = pick(TEST_MAIL.alarm, deps.env.TEAM_ALERT_LANGUAGE === "en" ? "en" : "de")
  const body = JSON.stringify({ allowed_mentions: { parse: [] }, content: text })
  const json = { "Content-Type": "application/json" }
  return [
    { what: "alert_channel", result: webhook ? await ask(deps, webhook, { method: "POST", headers: json, body }) : "missing" },
    { what: "alert_mail", result: email ? await sendTestMail(deps, email, TEST_MAIL.alarm) : "missing" },
  ]
}

export const connections = async (deps: ProbeDeps): Promise<Probe[]> => {
  const { TWITCH_CLIENT_ID: id, TWITCH_CLIENT_SECRET: secret, LASTFM_API_KEY: key, LASTFM_API_SECRET: own } = deps.env
  const twitch = id && secret ? await ask(deps, "https://id.twitch.tv/oauth2/token", { method: "POST", body: new URLSearchParams({ client_id: id, client_secret: secret, grant_type: "client_credentials" }) }) : "missing"
  return [
    // Twitch answers 400 to a client that does not exist.
    { what: "twitch", result: twitch === "wrong" ? "refused" : twitch },
    { what: "lastfm", result: key && own ? await ask(deps, "https://ws.audioscrobbler.com/2.0/", { method: "POST", body: new URLSearchParams({ method: "chart.gettopartists", api_key: key, limit: "1", format: "json" }) }) : "missing" },
  ]
}

export const tools = async (deps: ProbeDeps): Promise<Probe[]> => {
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

export const uplytech = async (deps: ProbeDeps): Promise<Probe[]> => {
  const { UPLYTECH_API_URL: address, UPLYTECH_API_KEY: key } = deps.env
  if (!address) return [{ what: "uplytech", result: "missing" }]
  if (!(await may(deps, hostOf(address), true))) return [{ what: "uplytech", result: "wrong" }]
  const base = address.replace(/\/+$/, "")
  const health: Probe = { what: "uplytech", result: await ask(deps, `${base}/api/v1/health`) }
  if (!key) return [health, { what: "uplytech_plans", result: "missing" }]
  return [health, { what: "uplytech_plans", result: await ask(deps, `${base}/api/v1/licenses/verify?product_slug=vectobeat&subject_type=discord_guild&subject_ref=100000`, bearer(key)) }]
}
