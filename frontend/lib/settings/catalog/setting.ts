/** What a setting is. */
import type { Words } from "@/lib/i18n/translate"

/**
 * Every environment variable VectoBeat reads, in one place (docs/settings.md).
 * SETTINGS are kept encrypted in the database and changed in the Control Panel.
 * FIXED stay in the .env, each with the reason. No values and no server code in here,
 * the page of the team reads this file too.
 */
export const SETTING_AREAS = ["mail", "payments", "discord", "community", "music", "alerts", "connections", "tools", "uplytech", "operation"] as const

export type SettingArea = (typeof SETTING_AREAS)[number]
export type Reader = "website" | "bot"
export type SettingType = "text" | "switch" | "number" | "url" | "email" | "choice" | "date" | "json"

export type Setting = {
  key: string
  area: SettingArea
  type: SettingType
  name: Words
  help: Words
  /** Never shown again once it is saved. */
  secret?: boolean
  readBy: Reader[]
  /** Who has to start again before a change counts. */
  restart?: Reader[]
  /** What counts while nothing is entered, as the code that reads it has it. */
  standard?: string
  options?: string[]
  min?: number
  max?: number
  /** The whole value has to match. */
  pattern?: RegExp
  /** Older names of the same value, only for taking over the .env. */
  aliases?: string[]
  /** For a secret: the addresses it is sent to. When one changes, the secret has to be entered again. */
  goesTo?: string[]
  /** Hosts in our own network are fine too, e.g. for Lavalink. */
  ownNetwork?: boolean
  /** Asked before the switch goes on. */
  ask?: Words
}
