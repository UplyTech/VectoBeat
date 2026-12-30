import { callGuildAction } from "../bot-status"
import { alarm, alarmReady } from "../team/alarm"
import { uplytech } from "../uplytech/config"
import { tellUplytech } from "../uplytech/events"
import { logError } from "../utils/error-handling"
import { botAway, botBack } from "./messages"
import { pushReady } from "./send"

/** Looks once a minute whether the bot answers, and says so after three misses, so that a restart wakes nobody. */
export const MISSES = 3
const EVERY_MS = 60_000

type Store = { get: (_key: string) => Promise<string | null>; set: (_key: string, _value: string, _seconds: number, _onlyNew?: boolean) => Promise<boolean> }
type Deps = { answers?: () => Promise<boolean>; store: Store; away?: () => Promise<unknown>; back?: () => Promise<unknown> }

const LOCK = "push:bot-watch"
const STATE = "push:bot-state"

/** Any answer will do, even a refusal: it means that the bot is running. */
const botAnswers = async () => (await callGuildAction("0", "state", {})).body.error !== "bot_unreachable"

export const lookOnce = async ({ answers = botAnswers, store, away = botAway, back = botBack }: Deps) => {
  // Only one of several instances looks.
  if (!(await store.set(LOCK, "1", 50, true))) return
  const missed = Number(await store.get(STATE)) || 0
  if (await answers()) {
    if (missed) await store.set(STATE, "0", 86_400)
    if (missed >= MISSES) await back()
    return
  }
  await store.set(STATE, String(missed + 1), 86_400)
  if (missed + 1 === MISSES) await away()
}

/** People who asked for it get a push message, the team its alarm. */
const tellAway = () => Promise.allSettled([botAway(), alarm("bot-away"), tellUplytech("incident.started", { kind: "bot-away" })])
const tellBack = () => Promise.allSettled([botBack(), alarm("bot-back"), tellUplytech("incident.ended", { kind: "bot-away" })])

const redisStore = async (): Promise<Store> => {
  const { sharedRedis } = await import("../rate-limit")
  return {
    get: (key) => sharedRedis.get(key),
    set: async (key, value, seconds, onlyNew) => Boolean(onlyNew ? await sharedRedis.set(key, value, "EX", seconds, "NX") : await sharedRedis.set(key, value, "EX", seconds)),
  }
}

export const startBotWatch = () => {
  if (!pushReady() && !alarmReady() && !uplytech()?.eventsPath) return
  const timer = setInterval(() => {
    redisStore().then((store) => lookOnce({ store, away: tellAway, back: tellBack })).catch((error) => logError("[VectoBeat] Watching the bot failed:", error))
  }, EVERY_MS)
  timer.unref?.()
}
