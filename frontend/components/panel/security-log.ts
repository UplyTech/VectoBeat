import { settingName, settingValue } from "./setting-words"

export type LogKind = "settings" | "keys" | "bot" | "logins"
export type LogEvent = { id: string; kind: LogKind; action: string; actor: string | null; createdAt: string; metadata: Record<string, any> | null }
type Words = { en: string; de: string }

/** What happened, in one sentence. The details stay behind a click. */
export const eventWords = (event: LogEvent, text: (_words: Words) => string, tr: (_text: string) => string): string => {
  const data = event.metadata ?? {}
  const label = data.label ?? data.tokenLabel
  const key: Words = label ? { en: `Key “${label}”`, de: `Schlüssel „${label}“` } : { en: "A key", de: "Ein Schlüssel" }
  const about = (en: string, de: string) => text({ en: `${key.en} ${en}`, de: `${key.de} ${de}` })
  const count = Number(data.removed ?? 0)
  switch (event.action) {
    case "created": return about("created", "erstellt")
    case "rotated": return about("replaced by a new one", "durch einen neuen ersetzt")
    case "revoked": return about("deleted", "gelöscht")
    case "disable": return about("switched off", "abgeschaltet")
    case "enable": return about("switched on again", "wieder eingeschaltet")
    case "mark_leak": return about("blocked because others may know it", "gesperrt, weil ihn andere kennen könnten")
    case "clear_leak": return about("no longer marked as known to others", "nicht mehr als bekannt markiert")
    case "expired": return about("expired", "abgelaufen")
    case "used": return about("used", "benutzt")
    case "set_expiry": return data.expiresAt ? about("got a new end date", "hat ein neues Ablaufdatum") : about("no longer expires", "läuft nicht mehr ab")
    case "panel_login": return text({ en: "Signed in to the Control Panel", de: "Im Control Panel angemeldet" })
    case "queue_trim": return count === 1 ? text({ en: "Took 1 double song out of the queue", de: "1 doppeltes Lied aus der Warteschlange genommen" }) : text({ en: `Took ${count} double songs out of the queue`, de: `${count} doppelte Lieder aus der Warteschlange genommen` })
    case "auto_restart": return text({ en: "Continued the music by itself", de: "Musik von selbst fortgesetzt" })
    case "command_throttled": return text({ en: "Too many commands at once, the bot paused briefly", de: "Zu viele Befehle auf einmal, der Bot hat kurz gewartet" })
    case "settings_changed": {
      const changes: Array<{ key: string; to?: unknown }> = Array.isArray(data.changes) ? data.changes : []
      if (changes.length === 1 && "to" in changes[0]) return `${settingName(changes[0].key, tr)}: ${settingValue(changes[0].key, changes[0].to, text, tr)}`
      const names = changes.map((change) => settingName(change.key, tr)).join(", ")
      return changes.length === 1 ? text({ en: `Setting changed: ${names}`, de: `Einstellung geändert: ${names}` }) : text({ en: `${changes.length} settings changed: ${names}`, de: `${changes.length} Einstellungen geändert: ${names}` })
    }
    default: {
      const words = event.action.replace(/[_-]+/g, " ").trim()
      return words ? words[0].toUpperCase() + words.slice(1) : text({ en: "Something changed", de: "Etwas wurde geändert" })
    }
  }
}

/** A key that asks every ten minutes would fill the page. The same event in a row of one day is one line. */
export const foldRepeats = (events: LogEvent[]): Array<LogEvent & { times: number }> => {
  const sign = (event: LogEvent) => JSON.stringify([event.action, event.actor, event.metadata?.tokenLabel ?? event.metadata?.label, new Date(event.createdAt).toDateString(), event.action === "settings_changed" ? event.id : ""])
  const lines: Array<LogEvent & { times: number }> = []
  for (const event of events) {
    const last = lines.at(-1)
    if (last && sign(last) === sign({ ...event, id: event.action === "settings_changed" ? event.id : last.id })) last.times += 1
    else lines.push({ ...event, times: 1 })
  }
  return lines
}
