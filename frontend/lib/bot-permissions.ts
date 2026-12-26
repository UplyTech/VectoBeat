import type { Words } from "./i18n/translate"

type Permission = { bit: bigint; name: Words; why: Words }

/**
 * The rights the bot asks for when it is invited, each with its reason. The invite link
 * and the page /permissions both read from here. Discord shows exactly this list, so
 * nothing belongs in it that the code does not use.
 */
export const BOT_PERMISSIONS: Permission[] = [
  { bit: 1n << 10n, name: { en: "View channels", de: "Kanäle ansehen" }, why: { en: "To find the voice channel you are sitting in.", de: "Damit er den Sprachkanal findet, in dem du sitzt." } },
  { bit: 1n << 20n, name: { en: "Connect", de: "Verbinden" }, why: { en: "To join your voice channel.", de: "Damit er in deinen Sprachkanal kommt." } },
  { bit: 1n << 21n, name: { en: "Speak", de: "Sprechen" }, why: { en: "Without this you hear nothing. Music counts as speaking.", de: "Ohne das hörst du nichts. Musik zählt als Sprechen." } },
  { bit: 1n << 25n, name: { en: "Use voice activity", de: "Sprachaktivierung" }, why: { en: "So that channels with push-to-talk do not cut the music off.", de: "Damit Kanäle mit Push-to-Talk die Musik nicht abwürgen." } },
  { bit: 1n << 11n, name: { en: "Send messages", de: "Nachrichten senden" }, why: { en: "To show what is playing and what comes next.", de: "Damit er zeigt, was läuft und was als Nächstes kommt." } },
  { bit: 1n << 38n, name: { en: "Send messages in threads", de: "In Threads schreiben" }, why: { en: "So that /play works in threads too.", de: "Damit /play auch in Threads klappt." } },
  { bit: 1n << 14n, name: { en: "Embed links", de: "Links einbetten" }, why: { en: "For the player with cover, bar and buttons.", de: "Für den Player mit Cover, Balken und Knöpfen." } },
  { bit: 1n << 15n, name: { en: "Attach files", de: "Dateien anhängen" }, why: { en: "For exports you ask for yourself.", de: "Für Exporte, die du selbst anforderst." } },
  { bit: 1n << 16n, name: { en: "Read message history", de: "Nachrichtenverlauf lesen" }, why: { en: "To update its own player message instead of posting a new one.", de: "Damit er seine eigene Player-Nachricht aktualisiert, statt eine neue zu schicken." } },
]

export const BOT_PERMISSION_VALUE = BOT_PERMISSIONS.reduce((sum, permission) => sum | permission.bit, 0n).toString()

/** What people worry about, and what the bot therefore never asks for. */
export const NOT_ASKED: Words<string[]> = {
  en: ["Administrator", "Kick or ban members", "Manage roles or channels", "Delete messages of others", "Mention everyone"],
  de: ["Administrator", "Leute kicken oder bannen", "Rollen oder Kanäle verwalten", "Nachrichten anderer löschen", "Alle erwähnen"],
}
