import { SERVER_FEATURE_GROUPS, type ServerFeatureSettings } from "@/lib/server-settings"

type Text = (_words: { en: string; de: string }) => string
type Tr = (_text: string) => string

const optionOf = (key: string) => SERVER_FEATURE_GROUPS.flatMap((group) => group.options).find((option) => option.key === key)

export const settingName = (key: keyof ServerFeatureSettings | string, tr: Tr) => tr(optionOf(key)?.label ?? key)

/** A stored value the way the page shows it. */
export const settingValue = (key: keyof ServerFeatureSettings | string, value: unknown, text: Text, tr: Tr): string => {
  const option = optionOf(key)
  if (typeof value === "boolean") return value ? text({ en: "on", de: "an" }) : text({ en: "off", de: "aus" })
  const choice = option?.choices?.find((entry) => entry.value === value)
  if (choice) return tr(choice.label)
  if ((key === "maxSongMinutes" || key === "songsPerPerson") && value === 0) return text({ en: "no limit", de: "keine Grenze" })
  if (key === "maxSongMinutes") return text({ en: `${value} minutes`, de: `${value} Minuten` })
  if (key === "voteSkipPercent") return value === 100 ? text({ en: "everyone", de: "alle" }) : text({ en: `more than ${value} %`, de: `mehr als ${value} %` })
  if (key === "leaveAfterMinutes") return value === 1 ? text({ en: "1 minute", de: "1 Minute" }) : text({ en: `${value} minutes`, de: `${value} Minuten` })
  if (key === "songsPerPerson" || key === "queueLimit") return text({ en: `${value} songs`, de: `${value} Lieder` })
  if (Array.isArray(value)) return value.map((entry) => tr(option?.options?.find((other) => other.value === entry)?.label ?? String(entry))).join(", ") || text({ en: "nothing", de: "nichts" })
  if (key === "automationWindow" && value) return `${value} UTC`
  return value === "" || value === null || value === undefined ? text({ en: "empty", de: "leer" }) : String(value)
}
