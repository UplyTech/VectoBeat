/** Functions for developers. */
import type { FunctionPage } from "../types"

export const FOR_DEVELOPERS: FunctionPage[] = [
  {
    slug: "webhooks",
    group: "build",
    scene: "mail",
    name: { en: "Webhooks", de: "Webhooks" },
    title: { en: "The bot calls you, not vice versa.", de: "Frag nicht nach, wir melden uns." },
    tile: { en: "Your program hears about it when a song begins.", de: "Dein Programm erfährt, wenn ein Lied beginnt." },
    intro: {
      en: "With the API your program asks. With a webhook it gets told. As soon as a song starts or the queue is empty, a message goes to an address you have entered.",
      de: "Bei der API fragt dein Programm nach. Beim Webhook bekommt es Bescheid. Sobald ein Lied startet oder die Warteschlange leer ist, geht eine Nachricht an eine Adresse, die du eingetragen hast.",
    },
    plan: "pro",
    steps: [
      { title: { en: "Enter your address", de: "Adresse eintragen" }, body: { en: "In the Control Panel under “Data and events”. It has to begin with https:// and be reachable from the internet.", de: "Im Control Panel unter „Daten und Ereignisse“. Sie muss mit https:// beginnen und aus dem Internet erreichbar sein." } },
      { title: { en: "Think of a secret word", de: "Geheimes Wort ausdenken" }, body: { en: "Every message is signed with it. So your program recognises that it really comes from us.", de: "Damit wird jede Nachricht unterschrieben. So erkennt dein Programm, dass sie wirklich von uns kommt." } },
      { title: { en: "Send a test", de: "Test senden" }, body: { en: "The button is on the same page and tells you whether your address has answered.", de: "Der Knopf steht auf derselben Seite und sagt dir, ob deine Adresse geantwortet hat." } },
    ],
    details: [
      { title: { en: "Which events there are", de: "Welche Ereignisse es gibt" }, body: { en: "Song starts, song is skipped, queue is empty, something breaks, and changes to the plan. Without a choice you get all of them.", de: "Lied startet, Lied übersprungen, Warteschlange leer, Störung und Änderungen am Plan. Ohne Auswahl bekommst du alle." } },
      { title: { en: "One attempt", de: "Ein Versuch" }, body: { en: "Every event is sent once. If your address sleeps at that moment, it has missed it.", de: "Jedes Ereignis wird einmal geschickt. Schläft deine Adresse gerade, hat sie es verpasst." } },
      { title: { en: "Not the webhooks of Discord", de: "Nicht die Webhooks von Discord" }, body: { en: "Those write a message into a channel and expect their own format. A small program in between translates.", de: "Die schreiben eine Nachricht in einen Kanal und erwarten ein eigenes Format. Dazwischen braucht es ein kleines Programm, das übersetzt." } },
    ],
    questions: [
      { q: { en: "What can I do with it?", de: "Was kann ich damit machen?" }, a: { en: "Switch the light when a song begins, for example. Or write down every song in your own table.", de: "Zum Beispiel das Licht umschalten, wenn ein Lied beginnt. Oder jedes Lied in eine eigene Tabelle schreiben." } },
      { q: { en: "Can I also collect the data later?", de: "Kann ich die Daten auch später abholen?" }, a: { en: "Yes, under “Data and events” you download a file with one event per line. That is part of Pro too.", de: "Ja, unter „Daten und Ereignisse“ lädst du eine Datei mit einem Ereignis pro Zeile herunter. Auch das gehört zu Pro." } },
    ],
    articles: ["from-play-to-first-note", "whats-new"],
    next: ["api", "automation", "connections"],
  },
  {
    slug: "moving",
    group: "build",
    scene: "move",
    name: { en: "Moving in", de: "Umzug" },
    title: { en: "Bring your habits along with you.", de: "Zieht um, ohne euch umzugewöhnen." },
    tile: { en: "Switch from another music bot without a break.", de: "Von einem anderen Musikbot wechseln, ohne Pause." },
    intro: {
      en: "Moving is awful, everybody knows that. Here you carry no boxes. You answer four questions about your old bot, and the Control Panel turns them into settings. Both bots can live side by side for a while.",
      de: "Umziehen ist furchtbar, das weiß jeder. Hier trägst du keine Kartons. Du beantwortest vier Fragen zu deinem alten Bot, und das Control Panel macht Einstellungen daraus. Beide Bots können eine Weile nebeneinander wohnen.",
    },
    plan: "free",
    planNote: { en: "The move itself is free. Saving playlists, another character in front of commands and staying in an empty channel start with Starter.", de: "Der Umzug selbst ist kostenlos. Playlists speichern, ein anderes Zeichen vor Befehlen und das Bleiben im leeren Kanal gibt es ab Starter." },
    steps: [
      { title: { en: "Answer the questions", de: "Fragen beantworten" }, body: { en: "In the Control Panel under “Moving in”. Nothing changes until you confirm it.", de: "Im Control Panel unter „Umzug“. Es ändert sich nichts, bevor du es bestätigst." } },
      { title: { en: "Fetch the playlists", de: "Playlists holen" }, body: { en: "Paste the link of a public list. In Free you put it behind the command, then it plays once.", de: "Füg den Link einer öffentlichen Liste ein. In Free setzt du ihn hinter den Befehl, dann läuft sie einmal." }, command: "/play" },
      { title: { en: "Type as before", de: "Tippen wie früher" }, body: { en: "The short forms p, s, q and np work as well, with the exclamation mark in front.", de: "Auch die Kurzformen p, s, q und np gehen, mit dem Ausrufezeichen davor." }, command: "!play" },
    ],
    talk: [
      { who: "Mila", command: "!play Low Tide FM" },
      { bot: { en: "Playing now", de: "Läuft jetzt" }, body: { en: "Low Tide FM, requested by Mila", de: "Low Tide FM, gewünscht von Mila" } },
      { who: "Noah", says: { en: "Wait, that is the new one?", de: "Moment, das ist schon der neue?" } },
    ],
    details: [
      { title: { en: "Two bots, one exclamation mark", de: "Zwei Bots, ein Ausrufezeichen" }, body: { en: "If both listen to the same character, both answer. Switch off commands as a chat message for one of them, or use slash commands until the old one has left.", de: "Hören beide auf dasselbe Zeichen, antworten beide. Schalte bei einem die Befehle als Chatnachricht ab, oder nehmt Slash-Befehle, bis der alte ausgezogen ist." } },
      { title: { en: "What stays behind", de: "Was zurückbleibt" }, body: { en: "The history and playlists stored inside the other bot. We can only read what exists as a public link at a music service.", de: "Der Verlauf und Playlists, die nur im anderen Bot liegen. Wir können nur lesen, was als öffentlicher Link bei einem Musikdienst steht." } },
      { title: { en: "The DJ role comes along", de: "Die DJ-Rolle kommt mit" }, body: { en: "It is a role in Discord and still there. You only tell the new bot about it, with /dj add-role.", de: "Sie ist eine Rolle in Discord und noch da. Du musst sie dem neuen Bot nur nennen, mit /dj add-role." } },
      { title: { en: "From server to server", de: "Von Server zu Server" }, body: { en: "If you run several servers, “Use on other servers” carries over the settings. You see beforehand what will change.", de: "Betreibst du mehrere Server, nimmt „Auf andere Server übertragen“ die Einstellungen mit. Du siehst vorher, was sich ändert." } },
    ],
    questions: [
      { q: { en: "Can both bots stay on the server?", de: "Können beide Bots auf dem Server bleiben?" }, a: { en: "Yes, as long as you like. At the same time in the same voice channel it only gets loud.", de: "Ja, so lange du willst. Gleichzeitig im selben Sprachkanal wird es allerdings laut." } },
      { q: { en: "How do I find out whether it is worth it?", de: "Wie finde ich heraus, ob sich der Wechsel lohnt?" }, a: { en: "On the page “Compare music bots” there are nine questions you can ask any bot. Ours has to answer them too.", de: "Auf der Seite „Musikbots vergleichen“ stehen neun Fragen, die du jedem Bot stellen kannst. Unserer muss sie auch beantworten." } },
    ],
    articles: ["moving-from-groovy-rythm", "nine-permissions"],
    next: ["playlists", "dj-roles", "look"],
  },
]
