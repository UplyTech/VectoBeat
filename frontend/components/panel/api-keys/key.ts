/** What a key is. */

export type Key = { id: string; label: string; lastFour: string; createdAt: string; rotatedAt?: string | null; lastUsedAt?: string | null; scopes: string[]; status: "active" | "disabled"; expiresAt?: string | null; leakDetected?: boolean }
export type Problem = { en: string; de: string }
export const PATH = "/api/control-panel/api-tokens"
export const LIMIT = 10
export const FAILED: Problem = { en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }

export const RIGHTS: Array<{ value: string; name: { en: string; de: string }; hint: { en: string; de: string } }> = [
  { value: "queue.read", name: { en: "Read the queue", de: "Warteschlange lesen" }, hint: { en: "See what is playing and what comes next", de: "Sehen, was läuft und was als Nächstes kommt" } },
  { value: "queue.write", name: { en: "Change the queue", de: "Warteschlange ändern" }, hint: { en: "Add, remove and move songs", de: "Lieder hinzufügen, entfernen und verschieben" } },
  { value: "automation.manage", name: { en: "Automation", de: "Automatisierung" }, hint: { en: "Start automatic actions and read their log", de: "Automatische Aktionen starten und ihr Protokoll lesen" } },
  { value: "integrations.manage", name: { en: "Events", de: "Ereignisse" }, hint: { en: "Send a test event to your address", de: "Ein Test-Ereignis an deine Adresse schicken" } },
]
