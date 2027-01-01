/** Kinds of entries. */
import type { LogKind } from "../security-log"

export const PAGE = 30

export const KINDS: Array<{ id: LogKind | "all"; label: { en: string; de: string } }> = [
  { id: "all", label: { en: "Everything", de: "Alles" } },
  { id: "settings", label: { en: "Settings", de: "Einstellungen" } },
  { id: "keys", label: { en: "API keys", de: "API-Schlüssel" } },
  { id: "logins", label: { en: "Sign-ins", de: "Anmeldungen" } },
  { id: "bot", label: { en: "The bot", de: "Der Bot" } },
]
