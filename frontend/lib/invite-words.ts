import type { Words } from "./i18n/translate"

/** The wording of the invite window in Discord. */
export const discordInviteWords: Words<{ asks: string; server: string; pick: string; confirm: string; back: string; label: string }> = {
  en: { asks: "wants to join your server", server: "Add to server", pick: "Friday Lounge", confirm: "Authorise", back: "Back", label: "The Discord window for inviting: pick a server, see the rights, press Authorise" },
  de: { asks: "möchte deinem Server beitreten", server: "Zum Server hinzufügen", pick: "Friday Lounge", confirm: "Autorisieren", back: "Zurück", label: "Das Fenster von Discord beim Einladen: Server wählen, Rechte ansehen, Autorisieren drücken" },
}
