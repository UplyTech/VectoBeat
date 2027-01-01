import { pick, type Words } from "@/lib/i18n/translate"
import { sendNotificationEmail } from "@/lib/mailer"
import { logError } from "@/lib/utils/error-handling"
import type { Env } from "./service"
import { settingsEnv } from "@/lib/settings"

/**
 * Wakes the team, only for what cannot wait: bot or website away, the same failure on many
 * servers, a payment or cancellation that does not go through, a reported insult.
 * The message says what happened and where to look. It names no customer.
 */
export const ALARMS = {
  "bot-away": () => ({ en: "The bot has not answered for three minutes", de: "Der Bot antwortet seit drei Minuten nicht" }),
  "bot-back": () => ({ en: "The bot is back", de: "Der Bot ist wieder da" }),
  "same-error": (count: number) => ({ en: `Songs break off on ${count} servers at the same time`, de: `Auf ${count} Servern brechen gleichzeitig Lieder ab` }),
  payment: () => ({ en: "A payment did not go through", de: "Eine Zahlung hat nicht geklappt" }),
  cancellation: () => ({ en: "A cancellation could not be carried out", de: "Eine Kündigung ließ sich nicht ausführen" }),
  settings: (count: number) => (count === 1 ? { en: "A setting was changed in the Control Panel", de: "Im Control Panel wurde eine Einstellung geändert" } : { en: `${count} settings were changed in the Control Panel`, de: `Im Control Panel wurden ${count} Einstellungen geändert` }),
  "settings-backup": () => ({ en: "Somebody downloaded a backup of the settings", de: "Jemand hat eine Sicherung der Einstellungen heruntergeladen" }),
  "licence-unchecked": () => ({ en: "The licence server cannot be reached. VectoBeat keeps running without limits", de: "Der Lizenzserver ist nicht erreichbar. VectoBeat läuft ohne Einschränkung weiter" }),
  "licence-refused": () => ({ en: "VectoBeat has no valid licence and only runs in local mode", de: "VectoBeat hat keine gültige Lizenz und läuft nur noch im lokalen Modus" }),
  insult: () => ({ en: "Somebody reported an insult", de: "Jemand hat eine Beleidigung gemeldet" }),
} satisfies Record<string, (_count: number) => Words>
export type AlarmKind = keyof typeof ALARMS

const PATHS: Record<AlarmKind, string> = { "bot-away": "/control-panel/admin/system", "bot-back": "/control-panel/admin/system", "same-error": "/control-panel/admin/errors", payment: "/control-panel/admin/plans", cancellation: "/control-panel/admin/tickets", settings: "/control-panel/admin/settings", "settings-backup": "/control-panel/admin/logs", "licence-unchecked": "/control-panel/admin/system", "licence-refused": "/control-panel/admin/system", insult: "/community/moderation" }
const QUIET_SECONDS = 3600

export const alarmSetup = (env: Env = settingsEnv()) => ({
  webhook: /^https:\/\/(?:(?:ptb|canary)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/.exec(env.TEAM_ALERT_WEBHOOK?.trim() ?? "")?.[0] ?? null,
  email: /^\S+@\S+\.\S+$/.exec(env.TEAM_ALERT_EMAIL?.trim() ?? "")?.[0] ?? null,
})
export const alarmReady = (env: Env = settingsEnv()) => Object.values(alarmSetup(env)).some(Boolean)

/** Whether this alarm is the first of the hour, over all instances. Without Redis one too many is better than none. */
const firstOfTheHour = async (key: string) => {
  try {
    const { sharedRedis } = await import("@/lib/rate-limit")
    return Boolean(await sharedRedis.set(`alarm:${key}`, "1", "EX", QUIET_SECONDS, "NX"))
  } catch {
    return true
  }
}

type Deps = { env?: Env; fetcher?: typeof fetch; mail?: typeof sendNotificationEmail; first?: (_key: string) => Promise<boolean> }

/** Never throws: what it is called from has something more important to do. */
export const alarm = async (kind: AlarmKind, { count = 1, key = "", path = PATHS[kind] }: { count?: number; key?: string; path?: string } = {}, { env = settingsEnv(), fetcher = fetch, mail = sendNotificationEmail, first = firstOfTheHour }: Deps = {}): Promise<boolean> => {
  const { webhook, email } = alarmSetup(env)
  if (!webhook && !email) return false
  if (!(await first(`${kind}:${key}`))) return false
  const title = pick(ALARMS[kind](count), env.TEAM_ALERT_LANGUAGE?.trim() === "en" ? "en" : "de")
  const url = `${(env.NEXT_PUBLIC_URL?.trim() || "https://vectobeat.uplytech.de").replace(/\/+$/, "")}${path}`
  const ways = [
    webhook && (async () => {
      const response = await fetcher(webhook, { method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(8000), body: JSON.stringify({ allowed_mentions: { parse: [] }, embeds: [{ title, url, color: kind === "bot-back" ? 0x34d399 : 0xff8a1e, timestamp: new Date().toISOString() }] }) })
      if (!response.ok) throw new Error(`Discord answered ${response.status}`)
    }),
    email && (async () => {
      await mail({ about: "needed", to: email, subject: `VectoBeat: ${title}`, text: `${title}\n\n${url}`, html: `<p>${title}</p><p><a href="${url}">${url}</a></p>` })
    }),
  ]
  const results = await Promise.allSettled(ways.map((way) => (way ? way() : undefined)))
  for (const result of results) if (result.status === "rejected") logError("[VectoBeat] Team alarm not delivered:", new Error(result.reason instanceof Error ? result.reason.message.replace(/https?:\S+/g, "") : "unknown"))
  return true
}
