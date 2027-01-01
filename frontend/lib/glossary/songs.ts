/** Words about songs. */
import type { Term } from "./shared"

export const SONG_TERMS: Term[] = [
  // ---- Music
  {
    id: "bpm", group: "music", see: ["beat", "house", "drum-and-bass"],
    term: { en: "BPM", de: "BPM" },
    short: { en: "Beats per minute, so the speed of a song. At 60 it ticks like a clock, at 120 twice as fast.", de: "Schläge pro Minute, also das Tempo eines Lieds. Bei 60 tickt es wie eine Uhr, bei 120 doppelt so schnell." },
    more: { en: "Songs with a similar number follow each other well. If you jump from 80 to 170, the room notices.", de: "Lieder mit ähnlicher Zahl passen gut hintereinander. Springst du von 80 auf 170, merkt das der ganze Raum." },
    link: "/blog/what-bpm-means",
  },
  {
    id: "beat", group: "music", see: ["bpm", "drop"],
    term: { en: "Beat", de: "Beat" },
    short: { en: "The even pulse to which your foot taps. In hip-hop people also mean the whole track below the voice.", de: "Der gleichmäßige Puls, zu dem dein Fuß wippt. Im Hip-Hop ist damit auch alles gemeint, was unter der Stimme läuft." },
    link: "/blog/what-bpm-means",
  },
  {
    id: "drop", group: "music", see: ["break", "bassboost", "house"],
    term: { en: "Drop", de: "Drop" },
    short: { en: "The moment when, after a build-up, bass and drums come back with full force.", de: "Der Moment, in dem nach einem Aufbau Bass und Trommeln mit voller Wucht einsetzen." },
    more: { en: "The place at which the whole voice channel falls silent or shouts. Whoever skips shortly before makes enemies.", de: "Die Stelle, an der im Sprachkanal alle schweigen oder alle brüllen. Wer kurz vorher überspringt, macht sich Feinde." },
    link: "/blog/what-makes-house-house",
  },
  {
    id: "break", group: "music", see: ["drop", "sample"],
    term: { en: "Break", de: "Break" },
    short: { en: "A part in which most instruments fall silent, often only the drums stay or go.", de: "Ein Teil, in dem die meisten Instrumente aussetzen. Oft bleiben nur die Trommeln, oder gerade die fehlen." },
    more: { en: "Hip-hop grew out of such breaks: people played the drum part again and again because everybody danced to it.", de: "Aus solchen Breaks ist Hip-Hop entstanden: Die Trommelstelle lief immer wieder von vorn, weil alle dazu tanzten." },
    link: "/blog/parts-of-a-song",
  },
  {
    id: "chorus", group: "music", see: ["verse", "bridge", "hook"],
    term: { en: "Chorus", de: "Refrain" },
    short: { en: "The part that comes back several times with the same words. The one everybody can sing.", de: "Der Teil, der mehrmals mit demselben Text wiederkommt. Also der, den alle mitsingen können." },
    more: { en: "For karaoke a good chorus is half the battle. With /timeshift you jump right there.", de: "Beim Karaoke ist ein guter Refrain die halbe Miete. Mit /timeshift springst du direkt hin." },
    link: "/blog/parts-of-a-song",
  },
  {
    id: "verse", group: "music", see: ["chorus", "bridge"],
    term: { en: "Verse", de: "Strophe" },
    short: { en: "The part that tells the story. The tune stays, the words change.", de: "Der Teil, der die Geschichte erzählt. Die Melodie bleibt, der Text wechselt." },
    more: { en: "Everybody knows the first one. From the second on you find out who has the lyrics open.", de: "Die erste können alle. Ab der zweiten zeigt sich, wer den Liedtext offen hat." },
    link: "/features/lyrics",
  },
  {
    id: "bridge", group: "music", see: ["verse", "chorus"],
    term: { en: "Bridge", de: "Bridge" },
    short: { en: "A part that comes only once, mostly before the last chorus, and sounds different from everything before.", de: "Ein Teil, der nur einmal kommt, meist vor dem letzten Refrain, und anders klingt als alles davor." },
    more: { en: "It is there so that the last chorus feels new again. So this is the wrong moment to fetch drinks.", de: "Sie ist dazu da, dass sich der letzte Refrain wieder frisch anfühlt. Zum Getränkeholen ist es der falsche Moment." },
    link: "/blog/parts-of-a-song",
  },
  {
    id: "hook", group: "music", see: ["chorus", "earworm"],
    term: { en: "Hook", de: "Hook" },
    short: { en: "The short bit of a song that gets stuck. It can be a line, a few notes or just a noise.", de: "Das kurze Stück eines Lieds, das hängen bleibt. Eine Zeile, ein paar Töne oder nur ein Geräusch." },
    more: { en: "In a music quiz you recognise a song by it. The title still does not come to you, that is a law of nature.", de: "Im Musikquiz erkennst du daran das Lied. Der Titel fällt dir trotzdem nicht ein, das ist ein Naturgesetz." },
    link: "/features/quiz",
  },
  {
    id: "earworm", group: "music", see: ["hook"],
    term: { en: "Earworm", de: "Ohrwurm" },
    short: { en: "A piece of music that goes round in your head although nothing is playing.", de: "Ein Stück Musik, das im Kopf weiterläuft, obwohl gar nichts spielt." },
    more: { en: "It often helps to listen to the song once to the end. The history knows what it was called.", de: "Oft hilft es, das Lied einmal ganz zu hören. Wie es hieß, weiß der Verlauf." },
    link: "/features/history",
  },
  {
    id: "crossfade", group: "music", see: ["bpm"],
    term: { en: "Crossfade", de: "Überblendung" },
    short: { en: "One song gets quieter while the next one is already getting louder. So there is no hole between them.", de: "Ein Lied wird leiser, während das nächste schon lauter wird. So entsteht dazwischen kein Loch." },
    more: { en: "VectoBeat does it a little differently: from Pro on a song fades out, and then the next one fades in. They do not play on top of each other.", de: "VectoBeat macht es etwas anders: Ab Pro blendet ein Lied aus, dann blendet das nächste ein. Übereinander laufen sie nicht." },
    link: "/features/sound",
  },
  {
    id: "equalizer", group: "music", see: ["bassboost", "treble"],
    term: { en: "Equalizer", de: "Equalizer" },
    short: { en: "Turns single ranges of the sound up or down, for example only the bass. EQ for short.", de: "Dreht einzelne Bereiche des Klangs lauter oder leiser, zum Beispiel nur den Bass. Kurz EQ." },
    more: { en: "In the Control Panel three finished settings are waiting for you: more bass, clear voices and night. Nobody has to push fifteen sliders.", de: "Im Control Panel warten drei fertige Einstellungen: mehr Bass, klare Stimmen und Nacht. Fünfzehn Regler schieben musst du nicht." },
    link: "/features/sound",
  },
  {
    id: "bassboost", group: "music", see: ["equalizer", "drop"],
    term: { en: "Bass boost", de: "Bassboost" },
    short: { en: "Makes the low notes louder than they were recorded.", de: "Macht die tiefen Töne lauter, als sie aufgenommen wurden." },
    more: { en: "Helps with small speakers. If you overdo it, all that is left of the song is a humming fridge.", de: "Hilft bei kleinen Boxen. Übertreibst du es, bleibt vom Lied nur ein brummender Kühlschrank." },
    link: "/features/sound",
  },
  {
    id: "treble", group: "music", see: ["equalizer", "opus"],
    term: { en: "Treble", de: "Höhen" },
    short: { en: "The high notes: cymbals, hissing S sounds, the shine on a guitar.", de: "Die hohen Töne: Becken, zischende S-Laute, der Glanz auf einer Gitarre." },
    more: { en: "Without treble a song sounds as if it came from the next room. In Free and Starter the bot takes some of it away, from Pro on all of it stays.", de: "Fehlen sie, klingt ein Lied wie aus dem Nebenzimmer. In Free und Starter nimmt der Bot etwas davon weg, ab Pro bleiben alle." },
    link: "/blog/headphones-or-speakers",
  },
]
