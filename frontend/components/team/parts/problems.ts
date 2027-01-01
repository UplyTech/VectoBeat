/** Errors in words. */
import { useCallback } from "react"
import type { Words } from "@/lib/i18n/translate"
import { useText } from "@/lib/ui-language"

const PROBLEMS: Record<string, Words> = {
  forbidden: { en: "Your role does not allow that.", de: "Das darf deine Rolle nicht." },
  unauthorized: { en: "You are signed out. Please sign in again.", de: "Du bist abgemeldet. Bitte melde dich neu an." },
  not_found: { en: "That is not there any more.", de: "Das gibt es nicht mehr." },
  no_database: { en: "The database does not answer at the moment.", de: "Die Datenbank antwortet gerade nicht." },
  log_unavailable: { en: "Nothing was changed, because the change could not be written into the log.", de: "Es wurde nichts geändert, weil sich die Änderung nicht ins Protokoll schreiben ließ." },
  mailbox_away: { en: "The mailbox does not answer, or it refuses the sign-in. Address, user and password are under Settings, Mail.", de: "Das Postfach antwortet nicht oder lehnt die Anmeldung ab. Adresse, Benutzer und Passwort stehen unter Einstellungen, E-Mail." },
  not_in_team: { en: "This person cannot answer tickets.", de: "Diese Person kann keine Tickets beantworten." },
  test_over: { en: "The test phase is over.", de: "Die Testphase ist vorbei." },
  person_missing: { en: "This person has taken their sign-up back.", de: "Diese Person hat ihre Anmeldung zurückgenommen." },
  empty: { en: "There is nothing written yet.", de: "Da steht noch nichts." },
  not_set_up: { en: "This area is not set up yet.", de: "Dieser Bereich ist noch nicht eingerichtet." },
  stop_not_set_up: { en: "The bot did not stop. Either he does not answer, or no command for it is set up on the server.", de: "Der Bot hat nicht angehalten. Entweder antwortet er nicht, oder auf dem Server ist kein Befehl dafür eingetragen." },
  service_away: { en: "The service does not answer at the moment. Please try again in a minute.", de: "Der Dienst antwortet gerade nicht. Versuch es bitte in einer Minute noch einmal." },
  service_refused: { en: "The service refuses the access key. It may have run out or miss a permission.", de: "Der Dienst lehnt den Zugangsschlüssel ab. Vielleicht ist er abgelaufen oder ihm fehlt ein Recht." },
  placeholders: { en: "What stands in curly brackets has to stay exactly as it is.", de: "Was in geschweiften Klammern steht, muss genau so bleiben." },
  too_long: { en: "That is too long for its place.", de: "Das ist zu lang für seinen Platz." },
  text_gone: { en: "This sentence does not exist any more. You can only decline the suggestion.", de: "Diesen Satz gibt es nicht mehr. Du kannst den Vorschlag nur ablehnen." },
  no_markup: { en: "Only text, please. Tags and character codes are not possible here.", de: "Bitte nur Text. Tags und Zeichencodes gehen hier nicht." },
  links_stay: { en: "Links and mentions have to stay exactly as they are in the original.", de: "Links und Erwähnungen müssen genau so bleiben wie im Original." },
  commands_stay: { en: "Leave commands such as `/play` in English. The bot puts in the name of the language by itself.", de: "Lass Befehle wie `/play` auf Englisch stehen. Den Namen in der Sprache setzt der Bot selbst ein." },
  name_letters: { en: "A name has at most 32 characters: small letters, digits, hyphen and underscore, without spaces.", de: "Ein Name hat höchstens 32 Zeichen: Kleinbuchstaben, Ziffern, Bindestrich und Unterstrich, ohne Leerzeichen." },
  name_taken: { en: "Something next to it already has this name.", de: "So heißt daneben schon etwas anderes." },
  reason_needed: { en: "Please write a reason. The person reads it.", de: "Bitte schreib einen Grund dazu. Die Person liest ihn." },
  nothing_to_change: { en: "That is already decided. Reload the page to see it.", de: "Das ist schon entschieden. Lade die Seite neu, dann siehst du es." },
  no_texts: { en: "There are no texts for this in the file.", de: "Dafür sind keine Texte in der Datei." },
  file_too_large: { en: "The file is larger than 4 MB.", de: "Die Datei ist größer als 4 MB." },
  not_allowed_yet: { en: "Nobody has allowed a look at this server, or the time is over.", de: "Den Einblick in diesen Server hat niemand erlaubt, oder die Zeit ist um." },
  already_asked: { en: "Somebody has already asked. Now it is up to the owner of the server.", de: "Es hat schon jemand gefragt. Jetzt ist der Besitzer des Servers dran." },
  does_not_want: { en: "This server does not want to be asked for a look.", de: "Dieser Server möchte nicht nach einem Einblick gefragt werden." },
  unknown_person: { en: "This person cannot be chosen.", de: "Diese Person lässt sich nicht auswählen." },
  not_accepted: { en: "The service does not accept that. Please check what you wrote.", de: "Der Dienst nimmt das so nicht an. Bitte prüf deine Eingabe." },
  slug_taken: { en: "Another article already has this address.", de: "Diese Adresse hat schon ein anderer Artikel." },
  too_many_requests: { en: "That was a bit much at once. Please wait a minute.", de: "Das war etwas viel auf einmal. Bitte warte eine Minute." },
  code_wrong: { en: "This code is not right, or it was already used. Please take the next one from your app.", de: "Dieser Code stimmt nicht oder wurde schon benutzt. Bitte nimm den nächsten aus deiner App." },
  code_locked: { en: "Too many wrong codes. Please try again later.", de: "Zu viele falsche Codes. Bitte versuch es später noch einmal." },
  session_needed: { en: "The settings only open for somebody who has signed in on the website.", de: "Die Einstellungen öffnen sich nur, wenn du dich auf der Website angemeldet hast." },
  setting_wrong: { en: "This value does not have the expected form.", de: "Dieser Wert hat nicht die erwartete Form." },
  setting_own_network: { en: "This address leads into our own network and is not allowed here.", de: "Diese Adresse führt in unser eigenes Netz und ist hier nicht erlaubt." },
  setting_unknown: { en: "This setting does not exist.", de: "Diese Einstellung gibt es nicht." },
  settings_not_ready: { en: "The settings are not ready yet. Please try again in a minute.", de: "Die Einstellungen sind noch nicht bereit. Bitte versuch es in einer Minute noch einmal." },
  secret_needed: { en: "An address changes. Please enter the password that goes with it again, the marked entries need it.", de: "Eine Adresse ändert sich. Bitte gib das Passwort dazu neu ein, die markierten Einträge brauchen es." },
  nothing_to_apply: { en: "There is nothing to apply.", de: "Es gibt nichts zu übernehmen." },
  nothing_to_undo: { en: "All of it already has the values from before.", de: "Hier gelten schon überall die Werte von davor." },
  draft_unreadable: { en: "A stored value can no longer be read. Please enter it again.", de: "Ein gespeicherter Wert lässt sich nicht mehr lesen. Bitte gib ihn neu ein." },
  password_length: { en: "The password needs at least 12 characters.", de: "Das Passwort braucht mindestens 12 Zeichen." },
  backup_unknown: { en: "This file is not a backup of the settings.", de: "Diese Datei ist keine Sicherung der Einstellungen." },
  backup_locked: { en: "The password does not fit this file, or the file was changed.", de: "Das Passwort passt nicht zu dieser Datei, oder die Datei wurde verändert." },
  owner_only: { en: "Only the owner can do that.", de: "Das kann nur der Besitzer." },
  changed_meanwhile: { en: "Something has changed in the meantime. Please look at it again.", de: "In der Zwischenzeit hat sich etwas geändert. Bitte sieh es dir noch einmal an." },
}

const FALLBACK: Words = { en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }

/** Turns the code of a route into a sentence. */
export const useProblem = () => {
  const text = useText()
  return useCallback((error: unknown) => text(PROBLEMS[error instanceof Error ? error.message : ""] ?? FALLBACK), [text])
}
