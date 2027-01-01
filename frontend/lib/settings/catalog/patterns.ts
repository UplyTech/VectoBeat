/** Patterns and shorthands for settings. */
import type { Reader } from "./setting"

export const WEB: Reader[] = ["website"]
export const BOT: Reader[] = ["bot"]
export const BOTH: Reader[] = ["website", "bot"]

/** Read by the bot once at its start. */
export const AT_START = { readBy: BOT, restart: BOT }

export const SNOWFLAKE = /\d{15,21}/
export const HOST = /[a-z0-9]([a-z0-9.\-_]*[a-z0-9])?|\[?[0-9a-f:]+\]?/i
export const DISCORD_WEBHOOK = /^https:\/\/((ptb|canary)\.)?discord(app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/
