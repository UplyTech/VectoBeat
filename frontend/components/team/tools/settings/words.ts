/** Words and answers of the settings. */
import type { Words } from "@/lib/i18n/translate"
import type { ProbeName, Result } from "@/lib/settings/probes"
import type { SettingsAnswer } from "@/lib/settings/service"

export const PATH = "/api/team/settings"
export type Page = Extract<SettingsAnswer, { version: number }>
export type Gate = "two_factor_setup" | "two_factor_code"
export type View = "values" | "history" | "backup" | "fixed"
export const isGate = (code: string): code is Gate => code === "two_factor_setup" || code === "two_factor_code"

export const PROBE_WORDS: Record<ProbeName, Words> = {
  smtp: { en: "Test mail to your own address", de: "Testmail an deine eigene Adresse" },
  imap: { en: "Support mailbox", de: "Support-Postfach" },
  stripe: { en: "Stripe", de: "Stripe" },
  stripe_price: { en: "Price at Stripe", de: "Preis bei Stripe" },
  bot_token: { en: "Token of the bot", de: "Token des Bots" },
  extra_bots: { en: "Further bot", de: "Weiterer Bot" },
  guild: { en: "Our Discord server", de: "Unser Discord-Server" },
  channel: { en: "Channel", de: "Kanal" },
  lavalink: { en: "Music server", de: "Musikserver" },
  alert_channel: { en: "Message to the Discord channel", de: "Nachricht in den Discord-Kanal" },
  alert_mail: { en: "Alarm by mail", de: "Alarm per Mail" },
  twitch: { en: "Twitch", de: "Twitch" },
  lastfm: { en: "Last.fm", de: "Last.fm" },
  sentry: { en: "Project in Sentry", de: "Projekt in Sentry" },
  github_team: { en: "GitHub token of the team", de: "GitHub-Token des Teams" },
  github_changelog: { en: "GitHub for the changelog", de: "GitHub für die Neuigkeiten" },
  uplytech: { en: "UplyTech API", de: "UplyTech API" },
  uplytech_plans: { en: "Licences at UplyTech", de: "Lizenzen bei UplyTech" },
}

export const RESULT_WORDS: Record<Result, Words> = {
  ok: { en: "works", de: "klappt" },
  missing: { en: "not entered", de: "nicht eingetragen" },
  refused: { en: "refuses the access", de: "lehnt den Zugang ab" },
  away: { en: "does not answer", de: "antwortet nicht" },
  not_found: { en: "not found", de: "nicht gefunden" },
  wrong: { en: "does not accept the value", de: "nimmt den Wert nicht an" },
  no_address: { en: "your account has no mail address", de: "in deinem Konto steht keine Mailadresse" },
}
