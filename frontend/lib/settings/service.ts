import { revalidatePath } from "next/cache"
import { apiAuthBypassEnabled } from "../api-auth"
import { sendBotControlAction } from "../bot-status"
import { getUserContact } from "../db"
import { recipientLanguage } from "../email-language"
import type { TeamGuard } from "../route-guards"
import { alarm as teamAlarm, alarmReady } from "../team/alarm"
import { audited } from "../team/audit"
import { TeamError } from "../team/errors"
import { teamDb, type Db } from "../team/tickets"
import { logError } from "../utils/error-handling"
import { mayBackUp } from "./access"
import { checkAddress } from "./addresses"
import { makeBackup, readBackup } from "./backup"
import { FIXED, SETTING_AREAS, settingOf, SETTINGS, type SettingArea } from "./catalog"
import { settingsEnv, snapshot, type Env } from "./index"
import { probe, PROBED, type ProbeDeps } from "./probes"
import { canSeal } from "./seal"
import { applyDraft, draftKeys, dropDraft, loadValues, readPage, saveDraft, undoRevision, valuesWithDraft, type SettingsPage, type Wish } from "./store"
import { announceSettings, refreshSettings } from "./sync"

/** What the page of the team can do. Every change goes into the log first, with names and never with values. */
export type Deps = { db?: Db; alarm?: typeof teamAlarm; tellBot?: () => Promise<unknown>; announce?: typeof announceSettings; repaint?: () => void; probe?: Partial<ProbeDeps>; checkAddress?: typeof checkAddress }
const LONGEST_TARGET = 180
const names = (keys: string[]) => {
  const all = keys.join(", ")
  return all.length <= LONGEST_TARGET ? all : `${all.slice(0, LONGEST_TARGET).replace(/, [^,]*$/, "")} …`
}

export type SettingsAnswer =
  | { off: "no_key" | "not_ready" }
  | (SettingsPage & { until: string; mayBackUp: boolean; alarm: boolean; openDoor: boolean; fixed: Array<{ key: string; set: boolean }>; probed: readonly SettingArea[] })

const YES = ["1", "true", "yes", "on"]
export const settingsPage = async (guard: Pick<TeamGuard, "role">, until: string, db: Db = teamDb(), env: Env = process.env): Promise<SettingsAnswer> => {
  if (!canSeal()) return { off: "no_key" }
  const page = await readPage(snapshot().startedWith, db)
  if (!page) return { off: "not_ready" }
  return {
    ...page,
    until,
    mayBackUp: guard.role === "admin",
    alarm: alarmReady(),
    /** Also when production ignores the switch: it does not belong into this .env. */
    openDoor: apiAuthBypassEnabled() || ["SKIP_API_AUTH", "DISABLE_API_AUTH", "ALLOW_UNAUTHENTICATED"].some((name) => YES.includes(env[name]?.trim().toLowerCase() ?? "")),
    fixed: FIXED.map(({ key }) => ({ key, set: Boolean(env[key]?.trim()) })),
    probed: PROBED,
  }
}

const wishesOf = (value: unknown): Wish[] => {
  const list = Array.isArray(value) ? value : []
  if (!list.length || list.length > SETTINGS.length) throw new TeamError(400, "setting_unknown")
  return list.map((entry) => {
    const { key, value: wanted } = (entry ?? {}) as Record<string, unknown>
    if (!settingOf(key) || (wanted !== null && typeof wanted !== "string")) throw new TeamError(400, "setting_unknown")
    return { key: key as string, value: wanted as string | null }
  })
}

export const keepDraft = async (guard: TeamGuard, changes: unknown, { db = teamDb(), ...deps }: Deps = {}) => {
  const wishes = wishesOf(changes)
  for (const { key, value } of wishes) if (value?.trim()) await (deps.checkAddress ?? checkAddress)(settingOf(key)!, value.trim())
  await audited({ actor: guard, area: "settings", action: "settings_draft", target: names(wishes.map(({ key }) => key)) }, () => saveDraft(guard, wishes, db), db as never)
}

export const forgetDraft = async (guard: TeamGuard, key: unknown, { db = teamDb() }: Deps = {}) => {
  const one = key === undefined || key === null ? null : settingOf(key)?.key
  if (one === undefined) throw new TeamError(400, "setting_unknown")
  await audited({ actor: guard, area: "settings", action: "settings_drop", target: one }, () => dropDraft(one, db), db as never)
}

/** Asks the bot to fetch its values. Without an answer it looks by itself within five minutes. */
const tellBot = () => sendBotControlAction("settings").catch(() => false)

export const applySettings = async (guard: TeamGuard, stamp: unknown, { db = teamDb(), ...deps }: Deps = {}) => {
  const before = settingsEnv()
  const waiting = await draftKeys(db)
  const { version, keys } = await audited({ actor: guard, area: "settings", action: "settings_apply", target: names(waiting), details: { count: waiting.length } }, () => applyDraft(guard, stamp, db), db as never)
  // From here on it is stored. What follows only spreads the news.
  await refreshSettings(db).catch((error) => logError("[VectoBeat] Settings applied, but not read again yet:", error))
  await (deps.announce ?? announceSettings)(version)
  try {
    ;(deps.repaint ?? (() => revalidatePath("/", "layout")))()
  } catch (error) {
    logError("[VectoBeat] Pages not renewed after a change of the settings:", error)
  }
  const bot = keys.some((key) => settingOf(key)?.readBy.includes("bot"))
  if (bot) void (deps.tellBot ?? tellBot)()
  // The old address hears of it too, so nobody can silence the alarm first.
  const alarm = deps.alarm ?? teamAlarm
  const news = { count: keys.length, key: String(version) }
  const after = settingsEnv()
  void alarm("settings", news, { env: before })
  if (["TEAM_ALERT_WEBHOOK", "TEAM_ALERT_EMAIL"].some((name) => before[name] !== after[name])) void alarm("settings", { ...news, key: `${version}:new` }, { env: after })
  return { version, count: keys.length }
}

export const undoSettings = async (guard: TeamGuard, version: unknown, { db = teamDb() }: Deps = {}) => {
  const keys = await audited({ actor: guard, area: "settings", action: "settings_undo", target: Number.isInteger(version) ? Number(version) : null }, () => undoRevision(guard, version, db), db as never)
  return { count: keys.length }
}

export const testSettings = async (guard: TeamGuard, area: unknown, { db = teamDb(), ...deps }: Deps = {}) => {
  if (!SETTING_AREAS.includes(area as SettingArea) || !PROBED.includes(area as SettingArea)) throw new TeamError(400, "setting_unknown")
  const values = await valuesWithDraft(db)
  const managed = new Set(SETTINGS.map((entry) => entry.key))
  const env: Env = { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !managed.has(name))), ...values }
  return audited({ actor: guard, area: "settings", action: "settings_test", target: String(area) }, async () => {
    const [contact, language] = await Promise.all([getUserContact(guard.discordId), recipientLanguage({ discordId: guard.discordId })])
    return { results: await probe(area as SettingArea, { env, ownEmail: contact.email ?? null, language: language === "de" ? "de" : "en", ...deps.probe }) }
  }, db as never)
}

export const backUpSettings = async (guard: TeamGuard, password: unknown, { db = teamDb(), ...deps }: Deps = {}) => {
  mayBackUp(guard.role)
  const loaded = await loadValues(db)
  if (!loaded) throw new TeamError(409, "settings_not_ready")
  const file = await audited({ actor: guard, area: "settings", action: "settings_backup", details: { count: Object.keys(loaded.values).length } }, () => makeBackup(loaded.values, password), db as never)
  const alarm = deps.alarm ?? teamAlarm
  void alarm("settings-backup", { key: String(Date.now()) })
  return { file }
}

/** Puts a backup into the draft. It counts after applying, like every other change. */
export const restoreSettings = async (guard: TeamGuard, file: unknown, password: unknown, { db = teamDb() }: Deps = {}) => {
  const loaded = await loadValues(db)
  if (!loaded) throw new TeamError(409, "settings_not_ready")
  const { wishes, left } = await readBackup(file, password, loaded.values)
  if (wishes.length) await audited({ actor: guard, area: "settings", action: "settings_restore", target: names(wishes.map(({ key }) => key)), details: { count: wishes.length } }, () => saveDraft(guard, wishes, db), db as never)
  return { count: wishes.length, left }
}
