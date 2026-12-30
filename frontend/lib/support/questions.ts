import type { Words } from "@/lib/i18n/translate"

/**
 * What people go through before they write to us: a few questions, then the article that
 * mostly helps. The bot asks the same in bot/src/utils/support_topics.py.
 */
export type Topic = "sound" | "songs" | "rights" | "panel" | "plan" | "report" | "other"
/** `ask` is the question above the choices, `command` something to type in Discord. */
export type Question = { label: Words; next?: Question[]; topic?: Topic; articles?: string[]; hint?: Words; ask?: Words; command?: string; link?: { href: string; label: Words } }

export const TOPIC_WORDS: Record<Topic, Words> = {
  sound: { en: "Sound and voice channel", de: "Ton und Sprachkanal" },
  songs: { en: "Songs and playlists", de: "Lieder und Playlists" },
  rights: { en: "Rights and DJ role", de: "Rechte und DJ-Rolle" },
  panel: { en: "Control Panel and website", de: "Control Panel und Website" },
  plan: { en: "Plan and payment", de: "Plan und Zahlung" },
  report: { en: "Report somebody", de: "Jemanden melden" },
  other: { en: "Something else", de: "Etwas anderes" },
}

const status = { href: "/status", label: { en: "Look at the status", de: "Status ansehen" } }

export const QUESTIONS: Question[] = [
  {
    label: { en: "I hear nothing", de: "Ich höre nichts" },
    ask: { en: "Is the bot in your voice channel?", de: "Ist der Bot in deinem Sprachkanal?" },
    next: [
      { label: { en: "The bot does not come into the channel", de: "Der Bot kommt nicht in den Kanal" }, topic: "sound", articles: ["first-song", "no-sound"], command: "/permissions", hint: { en: "Join a voice channel first, the bot comes to where you are. If it still does not, it lacks a right. This command shows which one.", de: "Geh zuerst selbst in einen Sprachkanal, der Bot kommt dorthin, wo du bist. Kommt er trotzdem nicht, fehlt ihm ein Recht. Dieser Befehl zeigt, welches." } },
      { label: { en: "The others hear it, only I do not", de: "Die anderen hören ihn, nur ich nicht" }, topic: "sound", hint: { en: "Then it is your Discord. Right-click the bot in the voice channel, on a phone hold it, and look at the slider. Everybody has their own.", de: "Dann liegt es an deinem Discord. Klick im Sprachkanal mit rechts auf den Bot, am Handy gedrückt halten, und sieh dir den Regler an. Den hat jeder für sich." } },
      { label: { en: "The bot is there, but nobody hears it", de: "Der Bot ist da, aber niemand hört ihn" }, topic: "sound", articles: ["no-sound"], command: "/volume 100", hint: { en: "The volume of the bot is probably at zero. Set it first. If that does not help, /permissions shows whether it may speak.", de: "Wahrscheinlich steht die Lautstärke des Bots auf null. Stell sie zuerst ein. Hilft das nicht, zeigt /permissions, ob er sprechen darf." } },
      { label: { en: "It is in another channel", de: "Er ist in einem anderen Kanal" }, topic: "sound", command: "/disconnect", hint: { en: "Go to the others, or send it out and start again in your channel.", de: "Geh zu den anderen, oder schick ihn hinaus und fang in deinem Kanal neu an." } },
      { label: { en: "It stutters or breaks off", de: "Es stockt oder bricht ab" }, topic: "sound", articles: ["no-sound"], hint: { en: "Try another region under Edit channel in Discord. If it stutters for everybody, write to us.", de: "Probier in Discord unter Kanal bearbeiten eine andere Region. Stockt es bei allen, schreib uns." } },
    ],
  },
  {
    label: { en: "The bot does not react", de: "Der Bot reagiert nicht" },
    ask: { en: "What does Discord show?", de: "Was zeigt Discord?" },
    next: [
      { label: { en: "The commands do not appear", de: "Die Befehle erscheinen nicht" }, topic: "other", articles: ["first-song"], hint: { en: "Close Discord completely and open it again, new commands often only appear then. Is the list still empty? Then invite the bot once more. Your settings stay.", de: "Schließ Discord ganz und öffne es neu, oft erscheinen neue Befehle erst dann. Ist die Liste immer noch leer? Dann lade den Bot noch einmal ein. Eure Einstellungen bleiben." } },
      { label: { en: "“The application did not respond”", de: "„Die Anwendung reagiert nicht“" }, topic: "other", link: status, hint: { en: "The status page says whether it is our fault. If everything is green there, wait a minute and try again.", de: "Die Statusseite sagt dir, ob es an uns liegt. Ist dort alles grün, warte eine Minute und versuch es noch einmal." } },
      { label: { en: "I may not use the command", de: "Ich darf den Befehl nicht benutzen" }, topic: "rights", command: "/dj show", hint: { en: "Your server has a DJ role, and you do not have it. This command shows the role. Ask somebody who runs the server.", de: "Euer Server hat eine DJ-Rolle, und du hast sie nicht. Dieser Befehl zeigt sie. Frag jemanden, der den Server leitet." } },
    ],
  },
  {
    label: { en: "Something about a song or a playlist", de: "Etwas mit einem Lied oder einer Playlist" },
    next: [
      { label: { en: "A song is not found", de: "Ein Lied wird nicht gefunden" }, topic: "songs", hint: { en: "Try the link instead of the title, or add the artist.", de: "Probier den Link statt des Titels, oder schreib den Interpreten dazu." }, articles: ["first-song"] },
      { label: { en: "I want to save or load a playlist", de: "Ich will eine Playlist speichern oder laden" }, topic: "songs", articles: ["playlists"] },
      { label: { en: "The music is supposed to go on", de: "Die Musik soll weiterlaufen" }, topic: "songs", articles: ["around-the-clock"] },
      { label: { en: "Somebody keeps skipping my songs", de: "Jemand überspringt ständig meine Lieder" }, topic: "rights", articles: ["dj-role"], command: "/dj add-role", hint: { en: "Choose a DJ role. From then on only people with this role may skip.", de: "Leg eine DJ-Rolle fest. Ab dann darf nur noch überspringen, wer diese Rolle hat." } },
    ],
  },
  {
    label: { en: "The Control Panel", de: "Das Control Panel" },
    ask: { en: "What happens there?", de: "Was passiert dort?" },
    next: [
      { label: { en: "My server is missing", de: "Mein Server fehlt" }, topic: "panel", hint: { en: "You see servers on which you have the right “Manage Server” and on which VectoBeat is. Did you only get the right just now? Then sign out and in again.", de: "Du siehst Server, auf denen du das Recht „Server verwalten“ hast und auf denen VectoBeat ist. Hast du das Recht gerade erst bekommen? Dann melde dich einmal ab und wieder an." } },
      { label: { en: "I cannot sign in", de: "Ich kann mich nicht anmelden" }, topic: "panel", hint: { en: "Allow cookies for this page and try again, preferably without a private window. If the second step asks for a code you no longer have, a backup code works too. Without one, write to us.", de: "Erlaube Cookies für diese Seite und versuch es noch einmal, am besten nicht im privaten Fenster. Fragt der zweite Schritt nach einem Code, den du nicht mehr hast, geht auch ein Ersatzcode. Hast du keinen, schreib uns." } },
      { label: { en: "It says the bot is away", de: "Da steht, der Bot ist weg" }, topic: "panel", link: status, hint: { en: "Mostly it is back within a minute. If not, the status page says what is going on.", de: "Meistens ist er nach einer Minute wieder da. Wenn nicht, steht auf der Statusseite, was los ist." } },
      { label: { en: "I do not find something", de: "Ich finde etwas nicht" }, topic: "panel", articles: ["control-panel"] },
    ],
  },
  {
    label: { en: "Plan, payment or cancellation", de: "Plan, Zahlung oder Kündigung" },
    ask: { en: "What would you like to do?", de: "Was möchtest du tun?" },
    next: [
      { label: { en: "Cancel", de: "Kündigen" }, topic: "plan", link: { href: "/vertraege-kuendigen", label: { en: "Cancel contracts here", de: "Verträge hier kündigen" } }, hint: { en: "That works without signing in, with the button at the bottom of every page. You get a confirmation by email.", de: "Das geht ohne Anmeldung, über den Knopf unten auf jeder Seite. Du bekommst eine Bestätigung per E-Mail." } },
      { label: { en: "Change the plan", de: "Plan wechseln" }, topic: "plan", articles: ["plan"], hint: { en: "In the Control Panel under Plan and billing. You see the new price before you confirm it.", de: "Im Control Panel unter Plan und Rechnung. Den neuen Preis siehst du, bevor du bestätigst." } },
      { label: { en: "I paid, but nothing changed", de: "Ich habe bezahlt, aber nichts ist passiert" }, topic: "plan", hint: { en: "Please check first whether you chose the right server, a plan always belongs to one. If it is right, write to us with the name of the server. We answer questions about plans first.", de: "Sieh bitte zuerst nach, ob du den richtigen Server gewählt hast, ein Plan gehört immer zu einem. Stimmt er, schreib uns den Namen des Servers. Fragen zu Plänen beantworten wir zuerst." } },
    ],
  },
  { label: { en: "Somebody behaves badly", de: "Jemand benimmt sich daneben" }, topic: "report", hint: { en: "In the forum every post has a button to report it, that is the fastest way.", de: "Im Forum hat jeder Beitrag einen Knopf zum Melden, das geht am schnellsten." } },
  { label: { en: "Something else", de: "Etwas anderes" }, topic: "other" },
]
