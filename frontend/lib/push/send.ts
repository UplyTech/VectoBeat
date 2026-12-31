import { community, type Db } from "../community/core"
import { isUiLanguage } from "../i18n/languages"
import { pick, type Words } from "../i18n/translate"
import { logError } from "../utils/error-handling"
import { COLUMN, subscriptionOf, type PushKind, type Subscription } from "./devices"
import { settingsEnv } from "../settings"

export type Message = {
  title: Words
  body: Words
  /** A page of ours, opened with a tap. */
  url: string
  /** A newer message with the same tag takes the place of the older one. */
  tag: string
  /** Seconds after which it is no longer worth showing. */
  lives: number
}
type Env = Record<string, string | undefined>
type Post = (_to: Subscription, _payload: string, _options: { TTL: number; vapidDetails: { subject: string; publicKey: string; privateKey: string }; timeout: number }) => Promise<unknown>
export type PushDeps = { db?: Db; env?: Env; post?: Post }

export const pushReady = (env: Env = settingsEnv()) => Boolean(env.PUSH_VAPID_PUBLIC_KEY && env.PUSH_VAPID_PRIVATE_KEY && env.PUSH_VAPID_SUBJECT)

const defaultPost: Post = async (to, payload, options) => (await import("web-push")).default.sendNotification(to, payload, options)
const AT_ONCE = 20

/** Sends a message to every device that has switched this kind on. Devices that no longer exist are deleted. */
export const push = async (kind: PushKind, where: Db, message: Message, { db, env = settingsEnv(), post = defaultPost }: PushDeps = {}): Promise<number> => {
  if (!pushReady(env)) return 0
  const rows: Db[] = await (db ?? community()).pushDevice.findMany({ where: { ...where, [COLUMN[kind]]: true } })
  return deliver(rows, message, { db, env, post })
}

export const deliver = async (rows: Db[], message: Message, { db, env = settingsEnv(), post = defaultPost }: PushDeps = {}): Promise<number> => {
  const store = db ?? community()
  const vapidDetails = { subject: env.PUSH_VAPID_SUBJECT!, publicKey: env.PUSH_VAPID_PUBLIC_KEY!, privateKey: env.PUSH_VAPID_PRIVATE_KEY! }
  let sent = 0
  const one = async (row: Db) => {
    const to = subscriptionOf(row)
    if (!to) return
    const language = isUiLanguage(row.language) ? row.language : "en"
    const payload = JSON.stringify({ title: pick(message.title, language), body: pick(message.body, language), url: message.url, tag: message.tag })
    try {
      await post(to, payload, { TTL: message.lives, vapidDetails, timeout: 10_000 })
      sent += 1
      await store.pushDevice.updateMany({ where: { endpointHash: row.endpointHash }, data: { lastUsedAt: new Date() } })
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) await store.pushDevice.deleteMany({ where: { endpointHash: row.endpointHash } })
      // The address of a device is personal, so only the status is logged.
      else logError("[VectoBeat] Push message not delivered:", new Error(`status ${status ?? "none"}`))
    }
  }
  for (let start = 0; start < rows.length; start += AT_ONCE) await Promise.all(rows.slice(start, start + AT_ONCE).map(one))
  return sent
}
