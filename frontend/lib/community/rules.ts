import type { Words } from "../i18n/translate"

/** Raise this when a rule changes. Everybody is asked once more then. */
export const RULES_VERSION = 1

export const FORUM_RULES: Array<{ title: Words; body: Words }> = [
  { title: { en: "Be kind.", de: "Bleib freundlich." }, body: { en: "Argue about the matter, not about the person. No insults, no hate.", de: "Streite über die Sache, nicht über die Person. Keine Beleidigungen, kein Hass." } },
  { title: { en: "Say what you did.", de: "Schreib, was du gemacht hast." }, body: { en: "What did you try, and what happened? Then somebody can help you.", de: "Was hast du probiert, und was ist passiert? Dann kann dir jemand helfen." } },
  { title: { en: "No advertising.", de: "Keine Werbung." }, body: { en: "Your own playlist is welcome. Links to shops, casinos and gifts are not.", de: "Deine eigene Playlist ist willkommen. Links zu Shops, Casinos und Geschenken nicht." } },
  { title: { en: "Keep private things private.", de: "Lass Privates privat." }, body: { en: "No tokens, passwords, addresses or messages from other people. Everybody can read along.", de: "Keine Tokens, Passwörter, Adressen oder Nachrichten von anderen. Hier lesen alle mit." } },
]
