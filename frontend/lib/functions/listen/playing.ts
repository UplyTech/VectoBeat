/** Functions around playing. */
import type { FunctionPage } from "../types"
import { SOURCE_PAGES } from "./sources"

const PLAYER_PAGES: FunctionPage[] = [
  {
    slug: "player",
    group: "listen",
    scene: "mixer",
    shot: "player",
    name: { en: "Player", de: "Player" },
    title: { en: "Press play, wherever you happen to be.", de: "Drück auf Play, egal wo du bist." },
    tile: { en: "Start and steer music, in Discord or in the browser.", de: "Musik starten und steuern, in Discord oder im Browser." },
    intro: {
      en: "One command starts a song. After that you steer with buttons below the message in Discord, or in the Control Panel with a record that really turns. Both show the same song at the same second.",
      de: "Ein Befehl startet ein Lied. Danach steuerst du mit Knöpfen unter der Nachricht in Discord oder im Control Panel, wo sich sogar eine Schallplatte dreht. Beide zeigen dasselbe Lied an derselben Stelle.",
    },
    plan: "free",
    planNote: { en: "Works in every plan. A single song may last 10 minutes in Free and 12 in Starter, from Pro on there is no limit.", de: "Geht in jedem Plan. Ein einzelnes Lied darf in Free 10 Minuten dauern, in Starter 12, ab Pro gibt es keine Grenze." },
    steps: [
      { title: { en: "Sit down in a voice channel", de: "Setz dich in einen Sprachkanal" }, body: { en: "The bot comes to where you are. If you are nowhere, it has nowhere to go and tells you so.", de: "Der Bot kommt dahin, wo du bist. Bist du nirgends, weiß er auch nicht wohin, und sagt dir das." } },
      { title: { en: "Name a song", de: "Nenn ein Lied" }, body: { en: "Type a title or paste a link behind the command.", de: "Schreib einen Titel oder einen Link hinter den Befehl." }, command: "/play" },
      { title: { en: "Steer with the buttons", de: "Steuere mit den Knöpfen" }, body: { en: "Pause, skip, stop and the volume sit right below the player message. If it has scrolled away, this brings it back down:", de: "Pause, Überspringen, Stopp und die Lautstärke sitzen direkt unter der Player-Nachricht. Ist sie weggerutscht, holst du sie so wieder nach unten:" }, command: "/nowplaying" },
    ],
    talk: [
      { who: "Mila", command: "/play Paper Satellites" },
      { bot: { en: "Playing now", de: "Läuft jetzt" }, body: { en: "Paper Satellites, requested by Mila", de: "Paper Satellites, gewünscht von Mila" } },
      { who: "Jonas", command: "/volume 60" },
      { bot: { en: "Volume set to 60%", de: "Lautstärke auf 60 % gestellt" } },
    ],
    details: [
      { title: { en: "Jump to the good part", de: "Spring zur guten Stelle" }, body: { en: "/timeshift 1:30 goes to minute one and a half, /replay back to the start. In the browser you drag the bar.", de: "/timeshift 1:30 springt zu Minute eins dreißig, /replay an den Anfang. Im Browser ziehst du am Balken." } },
      { title: { en: "Repeat", de: "Wiederholen" }, body: { en: "/loop repeats one song or the whole queue. One song for three hours is possible. Whether you still have friends afterwards is up to you.", de: "/loop wiederholt ein Lied oder die ganze Warteschlange. Drei Stunden dasselbe Lied sind möglich. Ob du danach noch Freunde hast, musst du selbst wissen." } },
      { title: { en: "Keys instead of a mouse", de: "Tasten statt Maus" }, body: { en: "In the Control Panel the space bar pauses, Shift and the right arrow go to the next song. The question mark shows the whole list.", de: "Im Control Panel hält die Leertaste an, Umschalt und Pfeil rechts springen zum nächsten Lied. Das Fragezeichen zeigt die ganze Liste." } },
      { title: { en: "If the bot restarts", de: "Wenn der Bot neu startet" }, body: { en: "It notes the song, the second and the queue. If it is back within 15 minutes and somebody is still there, the music goes on at the same place.", de: "Er merkt sich Lied, Stelle und Warteschlange. Ist er innerhalb von 15 Minuten zurück und noch jemand da, geht es an derselben Stelle weiter." } },
    ],
    questions: [
      { q: { en: "The bot is there, but I hear nothing. Why?", de: "Der Bot ist da, aber ich höre nichts. Warum?" }, a: { en: "Usually it lacks the right “Speak”, or somebody has turned its slider down in Discord. /permissions names whatever is missing.", de: "Meist fehlt ihm das Recht „Sprechen“, oder sein Regler in Discord steht ganz unten. /permissions nennt dir, was fehlt." } },
      { q: { en: "Does the player work on a phone?", de: "Geht der Player auch am Handy?" }, a: { en: "Yes, in the browser of your phone, without an app. In Discord the buttons are there as well.", de: "Ja, im Browser deines Handys, ohne App. In Discord sind die Knöpfe auch da." } },
      { q: { en: "Can I play a file of my own?", de: "Kann ich eine eigene Datei abspielen?" }, a: { en: "With /playfile. It takes MP3, FLAC, OGG, WAV and M4A.", de: "Mit /playfile. Das nimmt MP3, FLAC, OGG, WAV und M4A." } },
    ],
    articles: ["from-play-to-first-note", "one-queue-two-screens", "bot-is-there-but-silent"],
    next: ["queue", "sound", "member-page"],
  },
  {
    slug: "queue",
    group: "listen",
    scene: "road",
    shot: "phone",
    name: { en: "Queue", de: "Warteschlange" },
    title: { en: "What comes next is no secret.", de: "Was als Nächstes kommt, sehen alle." },
    tile: { en: "Collect songs, sort them and see how long they will last.", de: "Lieder sammeln, sortieren und sehen, wie lange sie reichen." },
    intro: {
      en: "Every new song goes to the end of the line, like at the bakery. Unlike at the bakery, you may move people around. In Discord with a command, in the browser with your mouse or finger.",
      de: "Jedes neue Lied stellt sich hinten an, wie beim Bäcker. Anders als beim Bäcker darfst du hier umsortieren. In Discord per Befehl, im Browser mit Maus oder Finger.",
    },
    plan: "free",
    planNote: { en: "100 songs in Free, up to 50,000 from Starter on.", de: "100 Lieder in Free, bis zu 50.000 ab Starter." },
    steps: [
      { title: { en: "Line up songs", de: "Lieder einreihen" }, body: { en: "Every further /play adds something. The link of a whole playlist works too.", de: "Jedes weitere /play legt etwas nach. Der Link einer ganzen Playlist geht auch." }, command: "/play" },
      { title: { en: "Have a look", de: "Nachsehen" }, body: { en: "In the browser it also says who wanted what. Blame can be assigned precisely.", de: "Im Browser steht auch dabei, wer sich was gewünscht hat. Schuldfragen lassen sich also klären." }, command: "/queue" },
      { title: { en: "Change the order", de: "Reihenfolge ändern" }, body: { en: "This moves a song from one place to another. In the player of the Control Panel you drag it there.", de: "So wandert ein Lied von einem Platz auf einen anderen. Im Player des Control Panels ziehst du es dorthin." }, command: "/move" },
    ],
    talk: [
      { who: "Kaya", says: { en: "How long until we are through?", de: "Wie lange haben wir noch?" }, command: "/queueinfo" },
      { bot: { en: "Queue", de: "Warteschlange" }, body: { en: "14 songs, 52:10 left", de: "14 Lieder, noch 52:10" } },
      { who: "Noah", command: "/shuffle" },
    ],
    details: [
      { title: { en: "Shuffle or clear out", de: "Mischen oder ausmisten" }, body: { en: "/shuffle mixes everything that waits. /remove takes out one song, /clear all of them. The song that is playing carries on.", de: "/shuffle mischt alles, was wartet. /remove nimmt ein Lied heraus, /clear alle. Das laufende Lied spielt dabei weiter." } },
      { title: { en: "A mistake is no drama", de: "Vertippt ist kein Drama" }, body: { en: "If you empty the queue in the Control Panel by accident, you can take it back for a minute.", de: "Hast du im Control Panel aus Versehen alles geleert, holst du es innerhalb einer Minute zurück." } },
      { title: { en: "Taking turns", de: "Abwechseln" }, body: { en: "Under “Sound and queue” you switch on “Take turns”. Then one song per person plays in turn, even if somebody has added forty.", de: "Unter „Klang und Warteschlange“ schaltest du „Abwechseln“ ein. Dann kommt reihum ein Lied pro Person, auch wenn jemand vierzig eingereiht hat." } },
    ],
    questions: [
      { q: { en: "What happens when the queue is empty?", de: "Was passiert, wenn die Warteschlange leer ist?" }, a: { en: "The music ends, and the bot leaves after five minutes. You change that time yourself. From Pro on it can carry on by itself.", de: "Die Musik endet, und der Bot geht nach fünf Minuten. Die Zeit stellst du selbst ein. Ab Pro kann er von allein weitermachen." } },
      { q: { en: "Who may sort?", de: "Wer darf sortieren?" }, a: { en: "Everyone, as long as there is no DJ role. In the Control Panel you choose between everyone, a vote and DJs only.", de: "Alle, solange es keine DJ-Rolle gibt. Im Control Panel wählst du zwischen allen, einer Abstimmung und nur DJs." } },
      { q: { en: "Can I set a smaller limit?", de: "Kann ich die Grenze kleiner machen?" }, a: { en: "Yes, from 50 songs up, with /settings queue-limit.", de: "Ja, ab 50 Liedern aufwärts, mit /settings queue-limit." } },
    ],
    articles: ["shuffle-or-order", "a-queue-that-climbs", "the-queue-hog"],
    next: ["votes-and-limits", "playlists", "always-on"],
  },
]

export const PLAYING = [...PLAYER_PAGES, ...SOURCE_PAGES]
