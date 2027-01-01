/** Every setting of the team area. */
import type { Words } from "@/lib/i18n/translate"
import type { Setting, SettingArea } from "./catalog/setting"
import { PEOPLE_SETTINGS } from "./catalog/people"
import { MUSIC_SETTINGS } from "./catalog/music"
import { TOOL_SETTINGS } from "./catalog/tools"

export { SETTING_AREAS } from "./catalog/setting"
export type { SettingArea, Reader, SettingType, Setting } from "./catalog/setting"

export const SETTINGS: Setting[] = [...PEOPLE_SETTINGS, ...MUSIC_SETTINGS, ...TOOL_SETTINGS]

export const AREA_WORDS: Record<SettingArea, Words> = {
  mail: { en: "Mail", de: "E-Mail" },
  payments: { en: "Payments", de: "Bezahlen" },
  discord: { en: "Discord", de: "Discord" },
  community: { en: "Community", de: "Community" },
  music: { en: "Music", de: "Musik" },
  alerts: { en: "Messages", de: "Meldungen" },
  connections: { en: "Connections", de: "Verbindungen" },
  tools: { en: "Sentry and GitHub", de: "Sentry und GitHub" },
  uplytech: { en: "UplyTech", de: "UplyTech" },
  operation: { en: "Operation", de: "Betrieb" },
}
