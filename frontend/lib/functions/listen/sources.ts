/** Where songs come from. */
import type { FunctionPage } from "../types"

export const SOURCE_PAGES: FunctionPage[] = [
  {
    slug: "sources",
    group: "listen",
    scene: "globe",
    name: { en: "Sources and search", de: "Quellen und Suche" },
    title: { en: "You name it, the bot finds it.", de: "Ein halber Titel reicht oft schon." },
    tile: { en: "Where songs come from and how you find the right one.", de: "Woher Lieder kommen und wie du das richtige findest." },
    intro: {
      en: "You can type a title or paste a link from a music service. If one source finds nothing, the bot asks the next one. You do not have to care which one it was.",
      de: "Du kannst einen Titel tippen oder den Link eines Musikdienstes einfügen. Findet eine Quelle nichts, fragt der Bot die nächste. Welche es am Ende war, kann dir egal sein.",
    },
    plan: "free",
    planNote: { en: "Free knows YouTube, YouTube Music, Spotify, SoundCloud and Deezer. Starter allows 15 sources, among them Bandcamp and Apple Music. From Pro on none is locked.", de: "Free kennt YouTube, YouTube Music, Spotify, SoundCloud und Deezer. Starter erlaubt 15 Quellen, darunter Bandcamp und Apple Music. Ab Pro ist keine gesperrt." },
    steps: [
      { title: { en: "Search by name", de: "Nach Namen suchen" }, body: { en: "Title and artist together hit best.", de: "Titel und Künstler zusammen treffen am besten." }, command: "/play" },
      { title: { en: "Choose from a list", de: "Aus einer Liste wählen" }, body: { en: "If a title exists forty times, write this as a normal message. You then get a few hits to choose from.", de: "Gibt es einen Titel vierzigmal, schreib das hier als normale Nachricht. Dann bekommst du ein paar Treffer zur Auswahl." }, command: "!search" },
      { title: { en: "Set what is allowed", de: "Festlegen, was erlaubt ist" }, body: { en: "The choice “Music sources” is in the Control Panel under “Sound and queue”.", de: "Die Auswahl „Musikquellen“ steht im Control Panel unter „Klang und Warteschlange“." } },
    ],
    talk: [
      { who: "Noah", command: "/play Low Tide FM Ana Quell" },
      { bot: { en: "Added to the queue", de: "In der Warteschlange" }, body: { en: "Low Tide FM by Ana Quell", de: "Low Tide FM von Ana Quell" } },
      { who: "Mila", says: { en: "That is the live version again.", de: "Das ist schon wieder die Liveversion." }, command: "!search Low Tide FM" },
    ],
    details: [
      { title: { en: "If a song breaks off", de: "Wenn ein Lied abbricht" }, body: { en: "The bot looks for the same recording in another source and goes on at the same place. After three attempts it gives up and takes the next song.", de: "Der Bot sucht dieselbe Aufnahme in einer anderen Quelle und macht an derselben Stelle weiter. Nach drei Versuchen gibt er auf und nimmt das nächste Lied." } },
      { title: { en: "Search in the browser", de: "Suche im Browser" }, body: { en: "Ctrl K opens a search over songs, playlists and settings. It understands commands as well.", de: "Strg K öffnet eine Suche über Lieder, Playlists und Einstellungen. Auch Befehle versteht sie." } },
      { title: { en: "Only free music", de: "Nur freie Musik" }, body: { en: "The streamer mode lets through only NoCopyrightSounds and incompetech.com, and shows the credit. That is no guarantee that a platform never mutes your stream.", de: "Der Streamer-Modus lässt nur NoCopyrightSounds und incompetech.com durch und zeigt die Quellenangabe. Eine Garantie, dass keine Plattform je deinen Stream stumm schaltet, ist das nicht." } },
    ],
    questions: [
      { q: { en: "Do I need an account with a music service?", de: "Brauche ich ein Konto bei einem Musikdienst?" }, a: { en: "No. You only need Discord.", de: "Nein. Du brauchst nur Discord." } },
      { q: { en: "Why does the bot not find my playlist?", de: "Warum findet der Bot meine Playlist nicht?" }, a: { en: "It has to be public. Lists a service puts together for you alone stay closed to it too.", de: "Sie muss öffentlich sein. Auch Listen, die ein Dienst nur für dich zusammenstellt, bleiben für ihn zu." } },
      { q: { en: "Where can I see which source a song came from?", de: "Wo sehe ich, woher unsere Lieder kommen?" }, a: { en: "In the Control Panel under Statistics there is a bar with the shares of the services.", de: "Im Control Panel unter Statistik zeigt ein Balken, welcher Dienst wie viel beigetragen hat." } },
    ],
    articles: ["when-a-song-breaks-off", "from-play-to-first-note"],
    next: ["radio", "playlists", "votes-and-limits"],
  },
  {
    slug: "radio",
    group: "listen",
    scene: "radio",
    name: { en: "Mood and radio", de: "Stimmung und Radio" },
    title: { en: "No ideas tonight? Name a mood.", de: "Keiner hat eine Idee, der Bot schon." },
    tile: { en: "A mix for the mood, or a station from anywhere.", de: "Ein Mix für die Stimmung oder ein Sender von irgendwo." },
    intro: {
      en: "There are evenings when everybody wants music and nobody wants to choose. For those you name a mood or a radio station, and the discussion is over.",
      de: "Es gibt Abende, da wollen alle Musik und keiner will aussuchen. Dann nennst du eine Stimmung oder einen Radiosender, und die Diskussion ist vorbei.",
    },
    plan: "free",
    steps: [
      { title: { en: "Pick a mood", de: "Stimmung wählen" }, body: { en: "Party, Focus, Chill or Gaming. Without a choice the bot takes what suits the time of day.", de: "Party, Focus, Chill oder Gaming. Ohne Angabe nimmt der Bot, was zur Uhrzeit passt." }, command: "/mood" },
      { title: { en: "Or a station", de: "Oder einen Sender" }, body: { en: "Type a name or a genre such as jazz. Discord suggests stations while you type.", de: "Tipp einen Namen oder ein Genre wie Jazz. Discord schlägt dir beim Tippen Sender vor." }, command: "/radio" },
      { title: { en: "Move on", de: "Weiterziehen" }, body: { en: "A station never ends by itself. When you have had enough, skip it like a song.", de: "Ein Sender hört nie von allein auf. Wenn es reicht, überspringst du ihn wie ein Lied." }, command: "/skip" },
    ],
    talk: [
      { who: "Jonas", says: { en: "I don't mind, you choose.", de: "Mir egal, sucht ihr aus." } },
      { who: "Kaya", says: { en: "Same here.", de: "Mir auch." } },
      { who: "Mila", command: "/mood chill" },
    ],
    details: [
      { title: { en: "Songs before stations", de: "Lieder vor Sendern" }, body: { en: "Whatever is waiting in the queue plays first. The station comes last, because after it nothing would ever have a turn.", de: "Was in der Warteschlange steht, läuft zuerst. Der Sender kommt ans Ende, denn nach ihm käme sonst nie wieder etwas dran." } },
      { title: { en: "Where the stations come from", de: "Woher die Sender kommen" }, body: { en: "From Radio Browser, a public list that volunteers look after. Only what you type is sent there.", de: "Aus Radio Browser, einer öffentlichen Liste, die Freiwillige pflegen. Dorthin geht nur, was du eintippst." } },
      { title: { en: "It can ask first", de: "Er kann auch fragen" }, body: { en: "If you switch on “Ask whether to play”, the bot offers a mood as soon as three people sit together. Once an evening at most, it has manners.", de: "Schaltest du „Fragen, ob er spielen soll“ ein, bietet der Bot eine Stimmung an, sobald drei Leute zusammensitzen. Höchstens einmal am Abend, er hat Manieren." } },
    ],
    questions: [
      { q: { en: "Can I add my own mood?", de: "Kann ich eine eigene Stimmung anlegen?" }, a: { en: "No, it stays at the four. For your own mix, a saved playlist from Starter on is the better way.", de: "Nein, es bleibt bei den vieren. Für deinen eigenen Mix nimmst du besser eine gespeicherte Playlist, die gibt es ab Starter." } },
      { q: { en: "My station does not play. What now?", de: "Mein Sender läuft nicht. Was nun?" }, a: { en: "Stations move or close down, and then the entry in the list is out of date. Try another one from the suggestions.", de: "Sender ziehen um oder machen zu, dann stimmt der Eintrag in der Liste nicht mehr. Nimm einen anderen aus den Vorschlägen." } },
    ],
    articles: ["radio-from-anywhere", "sunday-morning-radio", "first-twenty-minutes"],
    next: ["always-on", "quiz", "automation"],
  },
]
