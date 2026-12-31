import type { Words } from "../i18n/translate"

/**
 * First questions for the forum and first ideas, written by us and signed as the team.
 * The team area puts them online with one button. Their IDs are fixed, so nothing appears
 * twice, and pages can show them in the language of the reader. No invented people, no votes.
 */
export const TEAM_NAME = "VectoBeat-Team"
type Starter = { id: string; title: Words; body: Words }
type Thread = Starter & { topic: string }

export const STARTER_THREADS: Thread[] = [
  {
    id: "start-first-evening", topic: "playbooks",
    title: { en: "Your first evening with the bot: what would you have liked to know?", de: "Dein erster Abend mit dem Bot: Was hättest du gern vorher gewusst?" },
    body: { en: "We know the steps too well to see where they are unclear. Where did you get stuck, and what did you only find much later? What we read here goes into the guide.", de: "Wir kennen die Schritte zu gut, um zu sehen, wo sie unklar sind. Wo bist du hängen geblieben, und was hast du erst viel später gefunden? Was wir hier lesen, kommt in die Anleitung." },
  },
  {
    id: "start-rules", topic: "automation",
    title: { en: "Show your rules: what does the bot do on its own at your place?", de: "Zeig deine Regeln: Was macht der Bot bei dir von selbst?" },
    body: { en: "A greeting song on Fridays, quieter after ten, a mood when the queue is empty. Write your rule down as a sentence, starting with “If”. Others can copy it from here.", de: "Freitags ein Begrüßungslied, ab zehn Uhr leiser, eine Stimmung, wenn die Warteschlange leer ist. Schreib deine Regel als Satz auf, der mit „Wenn“ anfängt. Andere können sie dann übernehmen." },
  },
  {
    id: "start-skip", topic: "moderator-lounge",
    title: { en: "Who may skip on your server?", de: "Wer darf bei dir überspringen?" },
    body: { en: "Only DJs, a vote, or everybody? Tell us how many people are usually in the channel and what works for you. It helps whoever is just setting this up.", de: "Nur DJs, eine Abstimmung oder alle? Schreib dazu, wie viele Leute meistens im Kanal sind und was bei euch klappt. Das hilft allen, die das gerade einrichten." },
  },
  {
    id: "start-no-sound", topic: "resilience",
    title: { en: "No sound? These three details help us most", de: "Kein Ton? Diese drei Angaben helfen uns am meisten" },
    body: { en: "First, the time it happened, as exact as you can. Second, whether the bot was in the channel and what its message said. Third, whether another song played. Look at the status page before you write: if something is down there, we already know.", de: "Erstens die Uhrzeit, so genau du kannst. Zweitens, ob der Bot im Kanal war und was in seiner Nachricht stand. Drittens, ob ein anderes Lied lief. Schau vorher auf die Statusseite: Steht dort eine Störung, wissen wir schon Bescheid." },
  },
  {
    id: "start-new-look", topic: "previews",
    title: { en: "Website and Control Panel look different now. What gets in your way?", de: "Website und Control Panel sehen jetzt anders aus. Was stört dich?" },
    body: { en: "Something you no longer find, a text you do not understand, a page that jumps on your phone: write it here. A picture helps, and so does the name of your browser.", de: "Etwas, das du nicht mehr findest, ein Text, den du nicht verstehst, eine Seite, die auf dem Handy springt: Schreib es hierher. Ein Bild hilft, der Name deines Browsers auch." },
  },
  {
    id: "start-data", topic: "compliance",
    title: { en: "What does the bot store about my server?", de: "Was speichert der Bot über meinen Server?" },
    body: { en: "What is stored, why and for how long is on the privacy page. What the bot may do on Discord is on the permissions page, one right after the other. If a sentence there is unclear, ask here, and we will rewrite it.", de: "Was gespeichert wird, wofür und wie lange, steht auf der Datenschutzseite. Was der Bot auf Discord darf, steht auf der Seite „Was der Bot darf“, ein Recht nach dem anderen. Ist dort ein Satz unklar, frag hier nach, und wir schreiben ihn um." },
  },
]

export const STARTER_IDEAS: Starter[] = [
  {
    id: "start-duel",
    title: { en: "Song duel: two songs, the channel decides", de: "Lieder-Duell: zwei Lieder, der Kanal entscheidet" },
    body: { en: "The bot plays 30 seconds of each, everybody votes with a button, and the winner is played in full.", de: "Der Bot spielt von beiden 30 Sekunden an, alle stimmen per Knopf ab, und der Gewinner läuft ganz." },
  },
  {
    id: "start-calendar",
    title: { en: "The schedule in your own calendar", de: "Der Zeitplan im eigenen Kalender" },
    body: { en: "A link that shows the planned music evenings of your server in your calendar app, always up to date.", de: "Ein Link, der die geplanten Musikabende deines Servers in deiner Kalender-App zeigt, immer aktuell." },
  },
  {
    id: "start-stage-mode",
    title: { en: "A mode for stage channels", de: "Ein Modus für Stage-Kanäle" },
    body: { en: "The music gets quieter as soon as somebody speaks on the stage, and comes back when they are done.", de: "Die Musik wird leiser, sobald jemand auf der Bühne spricht, und kommt zurück, wenn die Person fertig ist." },
  },
]

const BY_ID = new Map<string, Starter>([...STARTER_THREADS, ...STARTER_IDEAS].map((entry) => [entry.id, entry]))
/** Title and text in both languages, or what somebody wrote in the one language they used. */
export const spoken = (row: { id: string; title: string; body?: string | null }): { title: Words; body: Words } => {
  const own = BY_ID.get(row.id)
  return own ?? { title: { en: row.title, de: row.title }, body: { en: row.body ?? "", de: row.body ?? "" } }
}
