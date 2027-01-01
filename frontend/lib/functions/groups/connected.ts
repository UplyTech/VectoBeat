/** Functions that connect other things. */
import type { FunctionPage } from "../types"

export const CONNECTED: FunctionPage[] = [
  {
    slug: "automation",
    group: "build",
    scene: "sofa",
    shot: "automation",
    name: { en: "Automation", de: "Automatisierung" },
    title: { en: "When this happens, do that.", de: "Wenn das passiert, dann mach das." },
    tile: { en: "Rules you write like a sentence.", de: "Regeln, die du wie einen Satz baust." },
    intro: {
      en: "You build rules from menus, and each one reads like a sentence. When the queue is empty, then play the mood Chill. When it is ten, turn it down to 40 percent until seven. After that you can stay on the sofa.",
      de: "Du baust Regeln aus Auswahlfeldern, und jede liest sich wie ein Satz. Wenn die Warteschlange leer ist, dann läuft die Stimmung Chill. Wenn es zehn ist, wird es leiser, auf 40 Prozent, bis sieben. Danach kannst du auf dem Sofa bleiben.",
    },
    plan: "starter",
    planNote: { en: "Rules come with Starter, up to 20 per server. Playing on by itself and tidying up belong to Pro.", de: "Regeln gehören zu Starter, bis zu 20 pro Server. Von selbst weiterspielen und Aufräumen gehören zu Pro." },
    steps: [
      { title: { en: "Open “Automation”", de: "„Automatisierung“ öffnen" }, body: { en: "In the settings of the Control Panel. The part with the rules is called “When this happens”.", de: "In den Einstellungen des Control Panels. Der Teil mit den Regeln heißt „Wenn, dann“." } },
      { title: { en: "Press “New rule”", de: "Auf „Neue Regel“ drücken" }, body: { en: "First you choose what happens, then what follows. The menu only offers what makes sense together.", de: "Erst wählst du, was passiert, dann, was folgt. Das Feld bietet nur an, was zusammenpasst." } },
      { title: { en: "Save", de: "Speichern" }, body: { en: "Every rule has a switch. So you can pause one without deleting it.", de: "Jede Regel hat einen Schalter. So kannst du eine pausieren, ohne sie zu löschen." } },
    ],
    details: [
      { title: { en: "It never interrupts", de: "Er fällt niemandem ins Wort" }, body: { en: "Music from a rule only begins when nothing is playing. After that the rule rests for half an hour, so that you can also say no.", de: "Musik aus einer Regel beginnt nur, wenn gerade nichts läuft. Danach ruht die Regel eine halbe Stunde, damit du auch Nein sagen kannst." } },
      { title: { en: "A rule or the schedule?", de: "Regel oder Zeitplan?" }, body: { en: "Rules with a time work while the bot is already in a voice channel. If it should come by itself, you need the schedule from Pro.", de: "Regeln mit Uhrzeit wirken, solange der Bot schon in einem Sprachkanal ist. Soll er von selbst kommen, brauchst du den Zeitplan ab Pro." } },
      { title: { en: "Double songs, from Pro", de: "Doppelte Lieder, ab Pro" }, body: { en: "“Tidy up” takes songs out of the queue that are in it twice. You can limit that to certain hours.", de: "„Aufräumen“ nimmt Lieder aus der Warteschlange, die zweimal drinstehen. Das lässt sich auf bestimmte Uhrzeiten beschränken." } },
      { title: { en: "The bot asks", de: "Der Bot fragt nach" }, body: { en: "If three people sit together in silence, it can ask in the music channel whether it should play something. That is off until you want it.", de: "Sitzen drei Leute schweigend zusammen, kann er im Musikkanal fragen, ob er etwas spielen soll. Das ist aus, bis du es willst." } },
    ],
    questions: [
      { q: { en: "What is a good first rule?", de: "Was ist eine gute erste Regel?" }, a: { en: "When the queue is empty, then play a mood. It saves the evening from that silence after the last song.", de: "Wenn die Warteschlange leer ist, dann läuft eine Stimmung. Das bewahrt den Abend vor der Stille nach dem letzten Lied." } },
      { q: { en: "Which comes first, a rule or autoplay?", de: "Was geht vor, Regel oder Autoplay?" }, a: { en: "The rule. Autoplay only gets its turn if no rule for the empty queue does something.", de: "Die Regel. Autoplay kommt nur dran, wenn keine Regel für die leere Warteschlange greift." } },
    ],
    articles: ["quiet-after-ten", "five-seconds-of-hello", "first-week-settings"],
    next: ["schedule", "greeting", "always-on"],
  },
  {
    slug: "connections",
    group: "build",
    scene: "camera",
    name: { en: "Connections", de: "Verbindungen" },
    title: { en: "Your stream shows which song is on.", de: "Dein Stream weiß, was gerade läuft." },
    tile: { en: "Twitch, OBS, Last.fm, Home Assistant and Stream Deck.", de: "Twitch, OBS, Last.fm, Home Assistant und Stream Deck." },
    intro: {
      en: "“What song is this?” is the most frequent question in any chat. The bot can answer it before anybody asks: as an overlay in your picture or as a message in your Twitch chat.",
      de: "„Wie heißt das Lied?“ ist die häufigste Frage in jedem Chat. Der Bot kann sie beantworten, bevor sie jemand stellt: als Einblendung im Bild oder als Nachricht in deinem Twitch-Chat.",
    },
    plan: "free",
    planNote: { en: "Overlay, Twitch, Last.fm and ListenBrainz are free. Home Assistant and Stream Deck need an API key, so Pro.", de: "Einblendung, Twitch, Last.fm und ListenBrainz sind kostenlos. Home Assistant und Stream Deck brauchen einen API-Schlüssel, also Pro." },
    steps: [
      { title: { en: "Open “Connections”", de: "„Verbindungen“ öffnen" }, body: { en: "In the settings of the Control Panel. Everything is off until you switch it on.", de: "In den Einstellungen des Control Panels. Alles ist aus, bis du es einschaltest." } },
      { title: { en: "Create the address for OBS", de: "Adresse für OBS erstellen" }, body: { en: "Keep it to yourself. If it gets out, “New address” ends the old one.", de: "Behalte sie für dich. Kommt sie in falsche Hände, beendet „Neue Adresse“ die alte." } },
      { title: { en: "Paste it into OBS", de: "In OBS einfügen" }, body: { en: "Under Sources you add a browser, 800 wide and 160 high. Done, the title now stands in your picture.", de: "Unter Quellen fügst du einen Browser hinzu, 800 breit und 160 hoch. Fertig, der Titel steht im Bild." } },
    ],
    details: [
      { title: { en: "Twitch chat", de: "Twitch-Chat" }, body: { en: "Every new song appears as a message, written by your own account. The bot may write there and nothing else.", de: "Jedes neue Lied erscheint als Nachricht, geschrieben von deinem eigenen Konto. Schreiben darf der Bot dort, sonst nichts." } },
      { title: { en: "Last.fm and ListenBrainz", de: "Last.fm und ListenBrainz" }, body: { en: "They belong to you and not to the server, so you connect them in your account. A song counts after half of it or after four minutes, if you were there.", de: "Die gehören zu dir und nicht zum Server, deshalb verbindest du sie in deinem Konto. Ein Lied zählt nach der Hälfte oder nach vier Minuten, wenn du dabei warst." } },
      { title: { en: "Your home joins in, from Pro", de: "Dein Zuhause macht mit, ab Pro" }, body: { en: "With Home Assistant the lamp can react to a pause, with a Stream Deck a key skips. The panel has templates to copy.", de: "Mit Home Assistant kann die Lampe auf eine Pause reagieren, mit einem Stream Deck überspringt eine Taste. Vorlagen zum Kopieren stehen im Panel." } },
    ],
    questions: [
      { q: { en: "May I play any music in my stream?", de: "Darf ich im Stream jede Musik spielen?" }, a: { en: "No, and the overlay changes nothing about that. The streamer mode only plays free music and shows the credit. It is no legal advice.", de: "Nein, und die Einblendung ändert daran nichts. Der Streamer-Modus spielt nur freie Musik und zeigt die Quellenangabe. Eine Rechtsberatung ist er nicht." } },
      { q: { en: "Can I have the overlay on the right?", de: "Geht die Einblendung auch rechts?" }, a: { en: "Yes, add ?side=right to the address. With ?cover=0 the picture disappears.", de: "Ja, häng ?side=right an die Adresse. Mit ?cover=0 verschwindet das Bild." } },
    ],
    articles: ["game-night", "one-queue-two-screens"],
    next: ["api", "webhooks", "sources"],
  },
  {
    slug: "api",
    group: "build",
    scene: "workshop",
    name: { en: "API", de: "API" },
    title: { en: "Build your own button for it.", de: "Bau dir deinen eigenen Knopf." },
    tile: { en: "Read and steer the queue from your own programs.", de: "Die Warteschlange aus eigenen Programmen lesen und steuern." },
    intro: {
      en: "An API is a door for programs. Yours asks what is playing, adds a song or skips one. So a website, a script or a big red button on your desk can operate the bot.",
      de: "Eine API ist eine Tür für Programme. Deins fragt, was läuft, fügt ein Lied hinzu oder überspringt eins. So kann eine Website, ein Skript oder ein großer roter Knopf auf dem Schreibtisch den Bot bedienen.",
    },
    plan: "pro",
    steps: [
      { title: { en: "Create a key", de: "Schlüssel erstellen" }, body: { en: "In the Control Panel under “API keys”. You see it only once, so copy it straight away.", de: "Im Control Panel unter „API-Schlüssel“. Du siehst ihn nur ein einziges Mal, also kopier ihn gleich." } },
      { title: { en: "Say what it may do", de: "Festlegen, was er darf" }, body: { en: "For a display, reading is enough. Give no more than the program needs.", de: "Für eine Anzeige reicht Lesen. Gib nicht mehr frei, als das Programm braucht." } },
      { title: { en: "Send the first call", de: "Die erste Anfrage schicken" }, body: { en: "The page “Developer” has examples for JavaScript and Python that you can copy.", de: "Auf der Seite für Entwickler stehen Beispiele für JavaScript und Python zum Kopieren." } },
    ],
    details: [
      { title: { en: "What works", de: "Was geht" }, body: { en: "Read the queue and the last 200 songs, add and remove songs, pause, skip and set the volume.", de: "Warteschlange und die letzten 200 Lieder lesen, Lieder hinzufügen und entfernen, anhalten, überspringen und die Lautstärke setzen." } },
      { title: { en: "One key, one server", de: "Ein Schlüssel, ein Server" }, body: { en: "Each key belongs to exactly one server, and there is room for ten. You can switch one off, replace it or let it expire after some days.", de: "Jeder Schlüssel gehört zu genau einem Server, Platz ist für zehn. Du kannst einen abschalten, ersetzen oder nach einer Weile ablaufen lassen." } },
      { title: { en: "How often", de: "Wie oft" }, body: { en: "100 calls a minute per key. If you ask all the time whether something has changed, webhooks are the better choice.", de: "100 Anfragen pro Minute und Schlüssel. Fragst du ständig nach, ob sich etwas getan hat, sind Webhooks die bessere Wahl." } },
    ],
    questions: [
      { q: { en: "Do I have to be able to program?", de: "Muss ich programmieren können?" }, a: { en: "A little. For a Stream Deck it is enough to copy the template under “Connections”.", de: "Ein bisschen. Für ein Stream Deck reicht es, die Vorlage unter „Verbindungen“ zu kopieren." } },
      { q: { en: "Can I put the key into my website?", de: "Kann ich den Schlüssel in meine Website schreiben?" }, a: { en: "Not into the part that visitors load. Whoever can read it there can steer your music.", de: "Nicht in den Teil, den Besucher laden. Wer ihn dort lesen kann, steuert eure Musik." } },
      { q: { en: "What if the key gets out?", de: "Was, wenn der Schlüssel bekannt wird?" }, a: { en: "Replace it in the panel. The old one then no longer opens anything.", de: "Ersetze ihn im Panel. Der alte öffnet dann nichts mehr." } },
    ],
    articles: ["from-play-to-first-note", "one-queue-two-screens"],
    next: ["webhooks", "connections", "statistics"],
  },
]
