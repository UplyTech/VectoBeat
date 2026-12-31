import { englishLine } from "@/lib/command-names"
import type { UiLanguage } from "@/lib/i18n/languages"

export type PanelCommand = { action: string; data?: Record<string, unknown> } | { view: string }

const PLAIN = ["skip", "pause", "resume", "stop", "shuffle"]
const VIEWS: Record<string, string> = { queue: "player", nowplaying: "player", lyrics: "player", history: "history", playlists: "playlists", help: "commands" }

/** Commands that work in the panel the way they do in Discord. */
export const PANEL_COMMANDS = ["play", ...PLAIN, "volume", "loop", "queue", "history", "help"]

/** Reads a line such as "/play lofi", also with the names of the language. Anything unknown or incomplete is null. */
export const parseCommand = (line: string, language: UiLanguage = "en"): PanelCommand | null => {
  const [, name, rest] = /^\/([a-z]+)\s*(.*)$/i.exec(englishLine(line, language)) ?? []
  if (!name) return null
  const command = name.toLowerCase()
  // Discord writes the name of the field in front: /play query:lofi
  const value = rest.replace(/^[\p{L}_-]+:(?!\/)\s*/iu, "").trim()
  if (command === "play") return value ? { action: "play", data: { query: value } } : null
  if (command === "volume") return /^\d{1,3}\s*%?$/.test(value) ? { action: "volume", data: { value: Math.min(200, parseInt(value, 10)) } } : null
  if (command === "loop") return ["off", "track", "queue"].includes(value) ? { action: "loop", data: { mode: value } } : null
  if (PLAIN.includes(command)) return { action: command }
  return Object.hasOwn(VIEWS, command) ? { view: VIEWS[command] } : null
}
