/** Functions around words and sound. */
import type { FunctionPage } from "../types"

export const SOUNDING: FunctionPage[] = [
  {
    slug: "lyrics",
    group: "listen",
    scene: "night",
    name: { en: "Lyrics", de: "Liedtexte" },
    title: { en: "So that is what they sing.", de: "Ach, das singen die da also." },
    tile: { en: "Read along, line by line, in the browser or in Discord.", de: "Mitlesen, Zeile für Zeile, im Browser oder in Discord." },
    intro: {
      en: "Half of all choruses are sung wrongly with great conviction. In the Control Panel the lyrics run along next to the record, and the line being sung is bright. In Discord a button does it.",
      de: "Die Hälfte aller Refrains wird mit voller Überzeugung falsch gesungen. Im Control Panel läuft der Text neben der Platte mit, die aktuelle Zeile leuchtet. In Discord reicht ein Knopf.",
    },
    plan: "free",
    steps: [
      { title: { en: "Press “Lyrics” in Discord", de: "In Discord auf „Liedtext“ drücken" }, body: { en: "The button sits below the player message.", de: "Der Knopf sitzt unter der Player-Nachricht." } },
      { title: { en: "Or write it", de: "Oder schreiben" }, body: { en: "This one has no slash, only the exclamation mark.", de: "Den gibt es nicht mit Schrägstrich, nur mit Ausrufezeichen." }, command: "!lyrics" },
      { title: { en: "Open the player in the browser", de: "Player im Browser öffnen" }, body: { en: "There the lyrics move along with the song. A click on a line jumps to it.", de: "Dort läuft der Text mit dem Lied mit. Ein Klick auf eine Zeile springt genau dorthin." } },
    ],
    details: [
      { title: { en: "Who writes the lyrics?", de: "Wer schreibt die Texte?" }, body: { en: "They come from LRCLIB, an open collection. People enter there which line begins at which second.", de: "Sie kommen von LRCLIB, einer offenen Sammlung. Leute tragen dort ein, bei welcher Sekunde welche Zeile beginnt." } },
      { title: { en: "Scroll without a fight", de: "Scrollen ohne Streit" }, body: { en: "If you scroll by hand, the lyrics leave you alone for a moment and only then follow the song again.", de: "Scrollst du selbst, lässt dich der Text kurz in Ruhe und läuft erst danach wieder mit." } },
      { title: { en: "Large on the television", de: "Groß auf dem Fernseher" }, body: { en: "The party view shows the same lines in letters you can read from the sofa.", de: "Die Partyansicht zeigt dieselben Zeilen so groß, dass du sie vom Sofa aus lesen kannst." } },
    ],
    questions: [
      { q: { en: "Why are there no lyrics for my song?", de: "Warum gibt es zu meinem Lied keinen Text?" }, a: { en: "Because nobody has written them down yet. The bot then says so instead of guessing.", de: "Weil ihn noch niemand aufgeschrieben hat. Der Bot sagt das dann, statt sich etwas auszudenken." } },
      { q: { en: "What is the difference to karaoke?", de: "Was ist der Unterschied zu Karaoke?" }, a: { en: "/karaoke puts the lyrics into the chat for everybody and moves them along. Here you read for yourself.", de: "/karaoke holt den Text für alle in den Chat und lässt ihn mitlaufen. Hier liest du für dich." } },
    ],
    articles: ["how-lyrics-know-the-time", "parts-of-a-song"],
    next: ["karaoke", "party", "player"],
  },
  {
    slug: "sound",
    group: "listen",
    scene: "sound",
    name: { en: "Sound", de: "Klang" },
    title: { en: "More bass, and the neighbours know too.", de: "Mehr Bass, sonst merkt es keiner." },
    tile: { en: "Bass, voices, night mode and soft transitions.", de: "Bass, Stimmen, Nachtklang und sanfte Übergänge." },
    intro: {
      en: "In the player you change the sound with one click, and everybody in the voice channel hears it. The rest is set once: how loud the bot begins, and what happens between two songs.",
      de: "Im Player änderst du den Klang mit einem Klick, und alle im Sprachkanal hören es. Den Rest stellst du einmal ein: wie laut der Bot anfängt und was zwischen zwei Liedern passiert.",
    },
    plan: "free",
    planNote: { en: "The four sounds and the volume work in Free. In Free and Starter songs have a little less treble. All the treble and the fade between songs come with Pro.", de: "Die vier Klänge und die Lautstärke gehen in Free. In Free und Starter haben Lieder etwas weniger Höhen. Alle Höhen und den sanften Übergang gibt es ab Pro." },
    steps: [
      { title: { en: "Choose a sound", de: "Klang wählen" }, body: { en: "In the player of the Control Panel you find “More bass”, “Clear voices” and “Night”. It takes a few seconds until you hear it.", de: "Im Player des Control Panels findest du „Mehr Bass“, „Klare Stimmen“ und „Nacht“. Bis du es hörst, dauert es ein paar Sekunden." } },
      { title: { en: "Set the volume", de: "Lautstärke einstellen" }, body: { en: "From 0 to 200 percent, for everybody. 100 is normal, 200 is a statement.", de: "Von 0 bis 200 Prozent, für alle. 100 ist normal, 200 ist eine Ansage." }, command: "/volume 60" },
      { title: { en: "Fix the start", de: "Den Start festlegen" }, body: { en: "This is how loud the bot is whenever it joins. It takes the right “Manage Server”.", de: "So laut ist der Bot immer, wenn er dazukommt. Dafür brauchst du „Server verwalten“." }, command: "/profile set-volume 40" },
    ],
    details: [
      { title: { en: "Fade between songs, from Pro", de: "Sanfter Übergang, ab Pro" }, body: { en: "A song gets quieter for the last seconds, and the next one starts softly. The two do not play on top of each other.", de: "Ein Lied wird in den letzten Sekunden leiser, das nächste fängt sanft an. Übereinander laufen die beiden nicht." } },
      { title: { en: "Quieter with more people", de: "Leiser bei mehr Leuten" }, body: { en: "If you switch it on, the bot turns itself down from four people on, and to half from eleven. It only counts heads and listens to nobody.", de: "Schaltest du es ein, dreht sich der Bot ab vier Leuten herunter, ab elf auf die Hälfte. Er zählt nur Köpfe und hört niemandem zu." } },
      { title: { en: "Just for you", de: "Nur für dich" }, body: { en: "Right-click the bot in the voice channel, or hold it on a phone. The slider in Discord changes only what you hear.", de: "Klick den Bot im Sprachkanal mit rechts an, am Handy hältst du ihn gedrückt. Der Regler in Discord ändert nur, was du hörst." } },
    ],
    questions: [
      { q: { en: "Is there nightcore or an echo?", de: "Gibt es Nightcore oder Hall?" }, a: { en: "No. There are the three sounds and the normal one. Nightcore versions you find by search, like any other song.", de: "Nein. Es gibt die drei Klänge und den normalen. Nightcore-Versionen findest du über die Suche, wie jedes andere Lied." } },
      { q: { en: "Do all songs become equally loud?", de: "Werden alle Lieder gleich laut?" }, a: { en: "No. /profile set-mastering puts a fixed equalizer on top, which evens out the sound but does not measure the loudness of each song.", de: "Nein. /profile set-mastering legt einen festen Equalizer darüber. Das gleicht den Klang etwas an, misst aber nicht, wie laut jedes Lied ist." } },
      { q: { en: "Does Pro sound better on every headphone?", de: "Klingt Pro auf jedem Kopfhörer besser?" }, a: { en: "On a phone speaker you will hardly notice it. With decent headphones you hear it in cymbals and voices.", de: "Am Handylautsprecher merkst du kaum etwas. Mit ordentlichen Kopfhörern hörst du es bei Becken und Stimmen." } },
    ],
    articles: ["headphones-or-speakers", "why-songs-differ-in-loudness", "quiet-after-ten"],
    next: ["player", "schedule", "automation"],
  },
  {
    slug: "always-on",
    group: "listen",
    scene: "clock",
    name: { en: "Around the clock", de: "Rund um die Uhr" },
    title: { en: "The bot stays when everybody leaves.", de: "Alle gehen, der Bot bleibt." },
    tile: { en: "Music without an end, for study rooms and night owls.", de: "Musik ohne Ende, für Lernräume und Nachteulen." },
    intro: {
      en: "Normally the bot pauses when nobody listens, and leaves after five minutes. For a room that is always open you change that. There are two switches: one makes it stay, the other makes it carry on.",
      de: "Normalerweise macht der Bot Pause, wenn keiner zuhört, und geht nach fünf Minuten. Für einen Raum, der immer offen ist, stellst du das um. Es gibt zwei Schalter: Mit dem einen bleibt er da, mit dem anderen macht er weiter.",
    },
    plan: "starter",
    planNote: { en: "Staying around the clock starts with Starter, playing on by itself with Pro. As long as plans are not on sale, a free server can ask for the staying in the Control Panel, free of charge.", de: "Rund um die Uhr bleiben gibt es ab Starter, von selbst weiterspielen ab Pro. Solange es Pläne noch nicht zu kaufen gibt, kann ein Free-Server das Bleiben im Control Panel kostenlos anfragen." },
    steps: [
      { title: { en: "Let it stay", de: "Bleiben lassen" }, body: { en: "Switch on “Stay around the clock” in the Control Panel under “Sound and queue”.", de: "Schalte im Control Panel unter „Klang und Warteschlange“ den Punkt „Rund um die Uhr bleiben“ ein." } },
      { title: { en: "Repeat the queue", de: "Warteschlange wiederholen" }, body: { en: "After the last song the first one begins again. That is free.", de: "Nach dem letzten Lied beginnt das erste wieder. Das ist kostenlos." }, command: "/loop Queue" },
      { title: { en: "Or let it choose, from Pro", de: "Oder ihn aussuchen lassen, ab Pro" }, body: { en: "When the queue is empty, it adds something itself.", de: "Ist die Warteschlange leer, legt er selbst etwas nach." }, command: "/profile set-autoplay" },
    ],
    details: [
      { title: { en: "What autoplay takes", de: "Was Autoplay nimmt" }, body: { en: "Mostly songs that have already played on your server, preferably by the artist who was on last. If it knows nothing yet, it searches for something similar.", de: "Vor allem Lieder, die bei euch schon gelaufen sind, am liebsten vom Künstler, der zuletzt dran war. Kennt er noch nichts, sucht er etwas Ähnliches." } },
      { title: { en: "Staying shorter or longer", de: "Kürzer oder länger warten" }, body: { en: "In every plan you set after how many minutes it leaves, from 1 to 60. If somebody comes back in time, the music goes on.", de: "In jedem Plan stellst du ein, nach wie vielen Minuten er geht, von 1 bis 60. Kommt rechtzeitig jemand zurück, geht die Musik weiter." } },
      { title: { en: "After a restart", de: "Nach einem Neustart" }, body: { en: "If the bot has to restart, it comes back into the empty channel as well and goes on where it was.", de: "Muss der Bot neu starten, kommt er auch in den leeren Kanal zurück und macht dort weiter, wo er war." } },
    ],
    questions: [
      { q: { en: "Does it play in several channels at once?", de: "Spielt er in mehreren Kanälen gleichzeitig?" }, a: { en: "Discord allows a bot one voice channel per server. With Pro, further VectoBeats come along, each in a channel of its own. Around the clock then holds for each of them.", de: "Discord erlaubt einem Bot einen Sprachkanal pro Server. Mit Pro kommen weitere VectoBeats dazu, jeder in seinem eigenen Kanal. Rund um die Uhr gilt dann für jeden." } },
      { q: { en: "Is it worth it for a small group?", de: "Lohnt sich das für eine kleine Runde?" }, a: { en: "If you meet twice a week, rather not. It comes within seconds when you type /play.", de: "Trefft ihr euch zweimal die Woche, eher nicht. Er ist in Sekunden da, wenn du /play tippst." } },
    ],
    articles: ["a-study-room-that-stays-open", "sunday-morning-radio"],
    next: ["schedule", "automation", "playlists"],
  },
]
