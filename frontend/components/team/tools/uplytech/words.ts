/** Names and troubles of the connection. */
import type { Words } from "@/lib/i18n/translate"
import { MEMBERSHIP_TIERS } from "@/lib/memberships"
import type { Check, Part, UplytechState } from "@/lib/uplytech/state"

export const PATH = "/api/team/uplytech"

export const VARIABLES: Record<string, Words> = {
  UPLYTECH_ENABLED: { en: "true switches the connection on", de: "true schaltet die Verbindung ein" },
  UPLYTECH_API_URL: { en: "Address of the UplyTech API, beginning with https", de: "Adresse der UplyTech API, beginnt mit https" },
  UPLYTECH_JWKS_URL: { en: "Address of the keys for the access of UplyTech, only in the .env on the server", de: "Adresse der Schlüssel für den Zugriff von UplyTech, nur in der .env auf dem Server" },
  UPLYTECH_API_KEY: { en: "Key of the UplyTech API, only for reading", de: "Schlüssel der UplyTech API, nur zum Lesen" },
}

export const PART_WORDS: Record<Part, { name: Words; what: Words }> = {
  plans: { name: { en: "Licences", de: "Lizenzen" }, what: { en: "A plan from UplyTech counts on servers that have none here.", de: "Ein Plan von UplyTech gilt auf Servern, die hier keinen haben." } },
  webhook: { name: { en: "Changes at once", de: "Änderungen sofort" }, what: { en: "UplyTech tells us when a licence changes. Without it we ask every five minutes.", de: "UplyTech sagt Bescheid, wenn sich eine Lizenz ändert. Sonst fragen wir alle fünf Minuten." } },
  central: { name: { en: "Access for UplyTech", de: "Zugriff für UplyTech" }, what: { en: "UplyTech can give plans, change server settings, answer tickets and look at accounts, invoices and numbers. Each time stands in the log.", de: "UplyTech kann Pläne vergeben, Servereinstellungen ändern, Tickets beantworten und Konten, Rechnungen und Zahlen ansehen. Jedes Mal steht im Protokoll." } },
  accounts: { name: { en: "Connected accounts", de: "Verbundene Konten" }, what: { en: "People can connect their UplyTech account. Nobody has to.", de: "Leute können ihr UplyTech-Konto verbinden. Niemand muss." } },
  events: { name: { en: "Messages to UplyTech", de: "Meldungen an UplyTech" }, what: { en: "New server, changed plan, new ticket and outage, without names and texts.", de: "Neuer Server, geänderter Plan, neues Ticket und Störung, ohne Namen und Texte." } },
  company: { name: { en: "Company data", de: "Unternehmensdaten" }, what: { en: "Fill in what is still open in our legal notice.", de: "Ergänzen, was in unserem Impressum noch offen ist." } },
  sales: { name: { en: "Sale of plans", de: "Verkauf der Pläne" }, what: { en: "UplyTech decides, as long as PAYMENTS_ENABLED is empty.", de: "UplyTech entscheidet, solange PAYMENTS_ENABLED leer ist." } },
}

export const TROUBLE: Record<string, Words> = {
  off: { en: "not set up", de: "nicht eingerichtet" },
  away: { en: "does not answer", de: "antwortet nicht" },
  paused: { en: "did not answer several times, the next try comes in half a minute", de: "hat mehrmals nicht geantwortet, der nächste Versuch kommt in einer halben Minute" },
  refused: { en: "refuses the key", de: "lehnt den Schlüssel ab" },
  not_found: { en: "does not offer this yet", de: "bietet das noch nicht an" },
  too_many: { en: "was asked too often", de: "wurde zu oft gefragt" },
  not_accepted: { en: "gave an answer we do not understand", de: "hat etwas geantwortet, das wir nicht verstehen" },
}

export const CHECKS: Record<Check["what"], Words> = {
  api: { en: "UplyTech API", de: "UplyTech API" },
  plans: { en: "Licences", de: "Lizenzen" },
  keys: { en: "Keys for the access of UplyTech", de: "Schlüssel für den Zugriff von UplyTech" },
  company: { en: "Company data and sale", de: "Unternehmensdaten und Verkauf" },
}

export const FACTS: Record<UplytechState["company"]["differs"][number], Words> = {
  name: { en: "name", de: "Name" },
  street: { en: "street", de: "Straße" },
  city: { en: "city", de: "Ort" },
  email: { en: "email address", de: "E-Mail-Adresse" },
}

export const tierName = (tier: string) => (Object.hasOwn(MEMBERSHIP_TIERS, tier) ? MEMBERSHIP_TIERS[tier as keyof typeof MEMBERSHIP_TIERS].name : tier)
