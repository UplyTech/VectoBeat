/** Functions that run at a time. */
import type { FunctionPage } from "../types"

export const PLANNED: FunctionPage[] = [
  {
    slug: "schedule",
    group: "evenings",
    scene: "clock",
    shot: "schedule",
    name: { en: "Schedule", de: "Zeitplan" },
    title: { en: "On Fridays at eight, music plays.", de: "Freitag um acht läuft von selbst Musik." },
    tile: { en: "Playlists at fixed times, with a reminder and a quiet night.", de: "Playlists zu festen Zeiten, mit Erinnerung und ruhiger Nacht." },
    intro: {
      en: "You choose a playlist, a voice channel, the days and a time. The bot joins by itself and starts. It is more punctual than most of your friends.",
      de: "Du wählst Playlist, Sprachkanal, Tage und Uhrzeit. Der Bot kommt von selbst und legt los. Pünktlicher als die meisten deiner Freunde ist er auch.",
    },
    plan: "pro",
    planNote: { en: "The whole schedule belongs to Pro. One entry plays one saved playlist, and a server has room for 25 entries.", de: "Der ganze Zeitplan gehört zu Pro. Ein Eintrag spielt eine gespeicherte Playlist, Platz ist für 25 Einträge." },
    steps: [
      { title: { en: "Create a playlist", de: "Playlist anlegen" }, body: { en: "The schedule only plays what is saved. Without a playlist it has nothing to say.", de: "Der Zeitplan spielt nur, was gespeichert ist. Ohne Playlist steht er mit leeren Händen da." }, command: "/playlist save" },
      { title: { en: "Press “New entry”", de: "Auf „Neuer Eintrag“ drücken" }, body: { en: "In the Control Panel under “Schedule”. On a computer you can click directly into the week.", de: "Im Control Panel unter „Zeitplan“. Am Computer klickst du auch direkt in die Woche." } },
      { title: { en: "Add a reminder", de: "Erinnerung dazunehmen" }, body: { en: "The bot then writes into a text channel some time before that it is about to begin.", de: "Dann schreibt der Bot eine Weile vorher in einen Textkanal, dass es gleich losgeht." } },
    ],
    talk: [
      { bot: { en: "Friday starts in 15 minutes in Living room, at 20:00.", de: "Freitag startet in 15 Minuten in Wohnzimmer, um 20:00." } },
      { who: "Mila", says: { en: "Fifteen minutes is enough for a pizza.", de: "Fünfzehn Minuten reichen für eine Pizza." } },
    ],
    details: [
      { title: { en: "Quieter at night", de: "Nachts leiser" }, body: { en: "You set from when to when and how loud. In the morning the bot turns up again. If somebody changes the volume by hand at night, that holds.", de: "Du legst fest, von wann bis wann und wie laut. Am Morgen dreht der Bot wieder auf. Stellt nachts jemand von Hand um, bleibt es dabei." } },
      { title: { en: "Along to events", de: "Mit zu Events" }, body: { en: "If you plan an event in a voice channel on Discord, the bot joins when it begins. If you like, with a playlist.", de: "Plant ihr in Discord ein Event in einem Sprachkanal, kommt der Bot zum Beginn dazu. Auf Wunsch gleich mit einer Playlist." } },
      { title: { en: "Summer time and time zone", de: "Sommerzeit und Zeitzone" }, body: { en: "All times hold in the time zone you choose for the server. When the clocks change, eight o'clock stays eight o'clock.", de: "Alle Uhrzeiten gelten in der Zeitzone, die du für den Server wählst. Wird die Uhr umgestellt, bleibt acht Uhr acht Uhr." } },
    ],
    questions: [
      { q: { en: "What if nobody is in the channel?", de: "Was, wenn niemand im Kanal ist?" }, a: { en: "The bot comes anyway. Without listeners it pauses and leaves again after the time you have set.", de: "Der Bot kommt trotzdem. Ohne Zuhörer macht er Pause und geht nach der eingestellten Zeit wieder." } },
      { q: { en: "Is there something without Pro?", de: "Geht so etwas auch ohne Pro?" }, a: { en: "Rules with a time come with Starter. They only act while the bot is already in a voice channel.", de: "Regeln mit Uhrzeit gehören zu Starter. Sie wirken aber nur, wenn der Bot schon in einem Sprachkanal ist." } },
    ],
    articles: ["quiet-after-ten", "sunday-morning-radio"],
    next: ["automation", "playlists", "always-on"],
  },
  {
    slug: "greeting",
    group: "evenings",
    scene: "gift",
    name: { en: "Entrance song", de: "Begrüßungslied" },
    title: { en: "Five seconds of fame at the door.", de: "Jetzt hast du deinen eigenen Auftritt." },
    tile: { en: "A few seconds of your song when you join.", de: "Ein paar Sekunden deines Lieds, wenn du dazukommst." },
    intro: {
      en: "Wrestlers have it, and now you do too: you enter the voice channel, and a snippet of your song plays. Five seconds at most, then the music goes on. Longer would be a concert.",
      de: "Wrestler haben es, jetzt du auch: Du betrittst den Sprachkanal, und ein Stück deines Lieds läuft. Höchstens fünf Sekunden, dann geht die Musik weiter. Alles darüber wäre ein Konzert.",
    },
    plan: "free",
    steps: [
      { title: { en: "The server says yes", de: "Der Server sagt Ja" }, body: { en: "In the Control Panel under “Automation” you make a rule: when somebody joins the channel, then play their greeting.", de: "Im Control Panel unter „Automatisierung“ legst du eine Regel an: Wenn jemand den Kanal betritt, dann läuft das Begrüßungslied." } },
      { title: { en: "You choose your song", de: "Du suchst dein Lied aus" }, body: { en: "With “start” you say at which second it begins. Take the good part.", de: "Mit „start“ sagst du, bei welcher Sekunde es losgeht. Nimm die gute Stelle." }, command: "/greeting set" },
      { title: { en: "Go out and in again", de: "Einmal raus und wieder rein" }, body: { en: "The bot has to be in the channel. Who comes back within half an hour is not greeted twice.", de: "Der Bot muss im Kanal sein. Wer innerhalb einer halben Stunde zurückkommt, wird nicht noch einmal begrüßt." } },
    ],
    talk: [
      { who: "Noah", command: "/greeting set song:Low Tide FM start:42" },
      { bot: { en: "Low Tide FM greets you from 0:42 on, for 5 s.", de: "Low Tide FM begrüßt dich ab 0:42, 5 s lang." } },
      { who: "Kaya", says: { en: "Why does it have a drum solo?", de: "Wieso ist da ein Trommelsolo drin?" } },
    ],
    details: [
      { title: { en: "Both have to want it", de: "Beide müssen wollen" }, body: { en: "Without a rule of the server nothing plays, and without a song of your own neither. So nobody is startled against their will. Except for the others in the channel.", de: "Ohne Regel des Servers läuft nichts, ohne eigenes Lied auch nicht. So wird niemand gegen seinen Willen angekündigt. Die anderen im Kanal müssen da allerdings durch." } },
      { title: { en: "It comes along", de: "Es kommt mit" }, body: { en: "Your song holds on every server that has switched greetings on.", de: "Dein Lied gilt auf jedem Server, der Begrüßungen eingeschaltet hat." } },
      { title: { en: "It is not counted", de: "Es zählt nirgends mit" }, body: { en: "A greeting appears in no history and in no statistics.", de: "Ein Begrüßungslied steht in keinem Verlauf und in keiner Statistik." } },
    ],
    questions: [
      { q: { en: "How do I get rid of mine?", de: "Wie werde ich meins wieder los?" }, a: { en: "With /greeting remove. /greeting show tells you which one you have.", de: "Mit /greeting remove. Welches du gerade hast, verrät /greeting show." } },
      { q: { en: "Can I choose one for somebody else?", de: "Kann ich eins für jemand anderen aussuchen?" }, a: { en: "No. Everybody chooses their own, for good reason.", de: "Nein. Jede Person sucht ihr eigenes aus, und das hat gute Gründe." } },
    ],
    articles: ["five-seconds-of-hello"],
    next: ["automation", "favorites", "quiz"],
  },
]
