"use client"

import { useCallback } from "react"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import { ApiError } from "@/lib/api-client"
import type { Words } from "@/lib/i18n/translate"
import { useText } from "@/lib/ui-language"

const PROBLEMS: Record<string, Words> = {
  unauthorized: { en: "You are signed out. Please sign in again.", de: "Du bist abgemeldet. Bitte melde dich noch einmal an." },
  two_factor_required: { en: "Please finish the second step of your sign-in first.", de: "Bitte schließ zuerst den zweiten Schritt deiner Anmeldung ab." },
  too_many_requests: { en: "That was a lot at once. Try again in a minute.", de: "Das war viel auf einmal. Versuch es in einer Minute noch einmal." },
  no_database: { en: "We cannot save anything right now. Please try again in a few minutes.", de: "Wir können gerade nichts speichern. Bitte versuch es in ein paar Minuten noch einmal." },
  bot_unreachable: { en: "The bot is not answering, and it has the numbers. Please try again later.", de: "Der Bot antwortet nicht, und er hat die Zahlen. Bitte versuch es später noch einmal." },
  bot_not_on_server: { en: "VectoBeat is not on this server.", de: "VectoBeat ist nicht auf diesem Server." },
  not_on_our_server: { en: "We cannot find you on our Discord server. Join it first, then try again.", de: "Wir finden dich nicht auf unserem Discord-Server. Tritt ihm zuerst bei und versuch es dann noch einmal." },
  writing_not_ready: { en: "Writing is not possible right now. You can ask on our Discord server.", de: "Schreiben geht gerade nicht. Auf unserem Discord-Server kannst du fragen." },
  rules_first: { en: "Please agree to the rules first. Reload the page for that.", de: "Bitte stimm zuerst den Regeln zu. Lade dafür die Seite neu." },
  title_too_short: { en: "The title is a bit short. Say in a few words what it is about.", de: "Der Titel ist etwas kurz. Sag in ein paar Worten, worum es geht." },
  body_too_short: { en: "Please write a little more.", de: "Bitte schreib noch etwas mehr." },
  thread_closed: { en: "This thread is closed.", de: "Dieser Beitrag ist geschlossen." },
  thread_missing: { en: "This thread is gone.", de: "Diesen Beitrag gibt es nicht mehr." },
  post_missing: { en: "This answer is gone.", de: "Diese Antwort gibt es nicht mehr." },
  text_missing: { en: "This text is already gone.", de: "Dieser Text ist schon weg." },
  not_allowed: { en: "You may not do that.", de: "Das darfst du nicht." },
  forbidden: { en: "You may not do that.", de: "Das darfst du nicht." },
  reason_needed: { en: "Please give a reason. The person reads it.", de: "Bitte nenn einen Grund. Die Person liest ihn." },
  word_too_short: { en: "At least three letters, please.", de: "Bitte mindestens drei Buchstaben." },
  idea_closed: { en: "The vote on this idea is over.", de: "Über diese Idee wird nicht mehr abgestimmt." },
  playlist_link_unknown: { en: "This is not a link we know. It works with Spotify, YouTube, SoundCloud, Deezer and Apple Music.", de: "Diesen Link kennen wir nicht. Es geht mit Spotify, YouTube, SoundCloud, Deezer und Apple Music." },
  invite_link_unknown: { en: "The invite has to begin with https://discord.gg/.", de: "Die Einladung muss mit https://discord.gg/ anfangen." },
  one_playlist_per_week: { en: "You have already suggested a playlist this week.", de: "Du hast diese Woche schon eine Playlist vorgeschlagen." },
  not_the_own_one: { en: "You cannot vote for your own playlist.", de: "Für deine eigene Playlist kannst du nicht stimmen." },
  words_not_allowed: { en: "There is a word in it that we do not show. Please write it differently.", de: "Da steht ein Wort drin, das wir nicht zeigen. Bitte schreib es anders." },
  event_missing: { en: "This evening has already begun or was cancelled.", de: "Dieser Abend hat schon angefangen oder wurde abgesagt." },
  time_is_over: { en: "This time is already over.", de: "Diese Uhrzeit ist schon vorbei." },
  person_missing: { en: "We cannot find anybody with this name. Only people with a public profile can be found.", de: "Wir finden niemanden mit diesem Namen. Finden kann man nur Leute mit öffentlichem Profil." },
  that_is_you: { en: "That is you.", de: "Das bist du selbst." },
  not_enough_points: { en: "You do not have enough points for that yet.", de: "Dafür hast du noch nicht genug Punkte." },
  not_yet: { en: "Points cannot be exchanged yet.", de: "Punkte kann man noch nicht einlösen." },
  test_over: { en: "This test is over.", de: "Dieser Test ist vorbei." },
  test_server_fixed: { en: "You already test on another server. Stop there first.", de: "Du testest schon auf einem anderen Server. Beende dort zuerst den Test." },
  launch_taken: { en: "Your server already had this month.", de: "Dein Server hatte diesen Monat schon." },
  launch_full: { en: "All hundred places are taken.", de: "Alle hundert Plätze sind vergeben." },
  empty: { en: "There is nothing written yet.", de: "Da steht noch nichts." },
  placeholders: { en: "Everything in curly brackets has to stay exactly as it is. VectoBeat fills it in.", de: "Alles in geschweiften Klammern muss genau so bleiben. Das füllt VectoBeat aus." },
  too_long: { en: "That is too long for its place. Please make it shorter.", de: "Das ist zu lang für seinen Platz. Bitte schreib es kürzer." },
  text_gone: { en: "This sentence is not on the website any more. Take the next one.", de: "Diesen Satz gibt es auf der Website nicht mehr. Nimm den nächsten." },
  already_accepted: { en: "Your version of this sentence is already in use.", de: "Deine Fassung von diesem Satz ist schon im Einsatz." },
  enough_waiting: { en: "500 of your suggestions are still waiting for us. Please give us a little time to read them.", de: "Von dir warten noch 500 Vorschläge auf uns. Gib uns bitte etwas Zeit zum Lesen." },
  no_markup: { en: "Only text, please. Tags and character codes are not possible here.", de: "Bitte nur Text. Tags und Zeichencodes gehen hier nicht." },
  links_stay: { en: "Links and mentions have to stay exactly as they are in the original.", de: "Links und Erwähnungen müssen genau so bleiben wie im Original." },
  commands_stay: { en: "Leave commands such as `/play` in English. The bot puts in the name of the language by itself.", de: "Lass Befehle wie `/play` auf Englisch stehen. Den Namen in der Sprache setzt der Bot selbst ein." },
  name_letters: { en: "A name has at most 32 characters: small letters, digits, hyphen and underscore, without spaces.", de: "Ein Name hat höchstens 32 Zeichen: Kleinbuchstaben, Ziffern, Bindestrich und Unterstrich, ohne Leerzeichen." },
  name_taken: { en: "Something next to it already has this name.", de: "So heißt daneben schon etwas anderes." },
  wish_needed: { en: "Please write one or two sentences about yourself.", de: "Bitte schreib ein oder zwei Sätze über dich." },
  signed_up_too_soon: { en: "You can sign up for this language again 14 days after our answer.", de: "Für diese Sprache kannst du dich 14 Tage nach unserer Antwort wieder anmelden." },
  no_days_yet: { en: "There are no days to take right now.", de: "Gerade gibt es keine Tage zum Einlösen." },
  too_many_tickets: { en: "Five of your questions are still open. Write into one of them, we read it there.", de: "Fünf Fragen von dir sind noch offen. Schreib in eine davon, wir lesen es dort." },
  not_found: { en: "That is not there any more.", de: "Das gibt es nicht mehr." },
  nothing_to_change: { en: "That is already decided. Reload the page to see it.", de: "Das ist schon entschieden. Lade die Seite neu, dann siehst du es." },
  guild_not_accessible: { en: "Only people who manage this server can do that.", de: "Das können nur Leute, die diesen Server verwalten." },
  already_granted: { en: "It is already switched on for this server.", de: "Für diesen Server ist es schon an." },
  on_sale: { en: "Plans are on sale now. It comes with Starter.", de: "Pläne gibt es jetzt zu kaufen. Es gehört zu Starter." },
  invalid_review: { en: "Something is missing: stars, a name and at least 20 letters.", de: "Es fehlt noch etwas: Sterne, ein Name und mindestens 20 Buchstaben." },
}
const FAILED: Words = { en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }

/** Requests to the community routes, and what went wrong in plain words. */
export function useCommunity() {
  const text = useText()
  const ask = usePanelRequest()
  const problem = useCallback((error: unknown) => text((error instanceof ApiError && PROBLEMS[error.message]) || FAILED), [text])
  return { ask, problem }
}
