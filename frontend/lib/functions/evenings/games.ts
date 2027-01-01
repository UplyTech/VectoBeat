/** Functions for games. */
import type { FunctionPage } from "../types"

export const GAMES: FunctionPage[] = [
  {
    slug: "quiz",
    group: "evenings",
    scene: "quiz",
    shot: "quiz",
    name: { en: "Music quiz", de: "Musikquiz" },
    title: { en: "Four titles, twenty seconds, one winner.", de: "Wer erkennt das Lied zuerst?" },
    tile: { en: "The bot plays a song, everybody guesses with a button.", de: "Der Bot spielt ein Lied an, alle raten per Knopf." },
    intro: {
      en: "The bot plays a piece from somewhere in a song and puts four titles below it. You have twenty seconds to press the right one. No preparation, no quizmaster who takes himself too seriously.",
      de: "Der Bot spielt ein Stück mitten aus einem Lied und stellt vier Titel darunter. Du hast zwanzig Sekunden, den richtigen zu drücken. Vorbereiten muss niemand etwas, und einen Quizmaster mit Glitzersakko braucht ihr auch nicht.",
    },
    plan: "free",
    planNote: { en: "The quiz with a mood is free. For your own songs you need a saved playlist, so Starter.", de: "Das Quiz mit einer Stimmung ist kostenlos. Für eigene Lieder braucht ihr eine gespeicherte Playlist, also Starter." },
    steps: [
      { title: { en: "Gather in the voice channel", de: "Im Sprachkanal treffen" }, body: { en: "Whoever starts the quiz has to sit in it. The questions appear in the text channel where you type.", de: "Wer das Quiz startet, muss drinsitzen. Die Fragen erscheinen in dem Textkanal, in dem du tippst." } },
      { title: { en: "Start", de: "Starten" }, body: { en: "Without anything else you get eight rounds of party music.", de: "Ohne weitere Angabe bekommt ihr acht Runden Partymusik." }, command: "/quiz start" },
      { title: { en: "Set it up to your taste", de: "Nach Geschmack einstellen" }, body: { en: "You choose the mood and between 3 and 15 rounds.", de: "Du wählst die Stimmung und zwischen 3 und 15 Runden." }, command: "/quiz start mood:chill rounds:5" },
    ],
    talk: [
      { who: "Jonas", command: "/quiz start" },
      { bot: { en: "Round 1 of 8", de: "Runde 1 von 8" }, body: { en: "Which song is this? You have 20 seconds.", de: "Welches Lied ist das? Du hast 20 Sekunden." } },
      { who: "Kaya", says: { en: "I know it. I just don't know what it's called.", de: "Das kenn ich. Ich weiß nur nicht, wie es heißt." } },
      { bot: { en: "That was Rooftop Static by Mono Fields.", de: "Das war Rooftop Static von Mono Fields." }, body: { en: "Right: Noah, Mila. The fastest gets 2 points.", de: "Richtig: Noah, Mila. Wer am schnellsten war, bekommt 2 Punkte." } },
    ],
    details: [
      { title: { en: "The points", de: "Die Punkte" }, body: { en: "The fastest right answer brings two points, every other right one brings one. Wrong answers cost nothing.", de: "Die schnellste richtige Antwort bringt zwei Punkte, jede andere richtige einen. Falsche kosten nichts." } },
      { title: { en: "No copying", de: "Abschreiben geht nicht" }, body: { en: "What you press stays hidden from the others until the round is over. The first answer counts, changing your mind does not.", de: "Was du drückst, sehen die anderen erst am Ende der Runde. Die erste Antwort zählt, umentscheiden gilt nicht." } },
      { title: { en: "Your music waits", de: "Eure Musik wartet" }, body: { en: "What was playing before the quiz goes on afterwards, at the same second and with the same queue.", de: "Was vor dem Quiz lief, geht danach weiter, an derselben Stelle und mit derselben Warteschlange." } },
    ],
    questions: [
      { q: { en: "Can we quiz with our own songs?", de: "Können wir mit eigenen Liedern raten?" }, a: { en: "Yes, name a saved playlist behind “playlist”. It needs at least four different songs of a minute or more.", de: "Ja, nenn hinter „playlist“ eine gespeicherte Playlist. Sie braucht mindestens vier verschiedene Lieder, die eine Minute oder länger sind." } },
      { q: { en: "How do I end it early?", de: "Wie breche ich ab?" }, a: { en: "With /quiz stop. If nobody answers three rounds in a row, the bot ends it by itself.", de: "Mit /quiz stop. Antwortet drei Runden lang niemand, hört der Bot von allein auf." } },
      { q: { en: "Does the bot keep the points?", de: "Merkt sich der Bot die Punkte?" }, a: { en: "Only until the end of the quiz. For a league somebody has to write them down.", de: "Nur bis zum Ende des Quiz. Für eine Liga muss jemand mitschreiben." } },
    ],
    articles: ["music-quiz", "birthday-in-the-voice-channel", "game-night"],
    next: ["karaoke", "party", "playlists"],
  },
  {
    slug: "karaoke",
    group: "evenings",
    scene: "karaoke",
    shot: "karaoke",
    name: { en: "Karaoke", de: "Karaoke" },
    title: { en: "Sing along, your camera is off.", de: "Sing ruhig, die Kamera ist aus." },
    tile: { en: "The lyrics run along in the chat.", de: "Der Text läuft im Chat mit." },
    intro: {
      en: "While a song plays, the lyrics appear in the chat, and the line whose turn it is stands there in large letters. Whether you hit the notes, the bot does not judge. Your friends will.",
      de: "Während ein Lied läuft, erscheint der Text im Chat, und die Zeile, die gerade dran ist, steht groß da. Ob du die Töne triffst, bewertet der Bot nicht. Das erledigen deine Freunde.",
    },
    plan: "free",
    steps: [
      { title: { en: "Start a song", de: "Lied starten" }, body: { en: "Take one that everybody knows. The second verse separates the wheat from the chaff anyway.", de: "Nimm eins, das alle kennen. Bei der zweiten Strophe trennt sich sowieso die Spreu vom Weizen." }, command: "/play" },
      { title: { en: "Switch on the lyrics", de: "Text einschalten" }, body: { en: "From now on they move along, with the next songs too.", de: "Ab jetzt läuft er mit, auch bei den nächsten Liedern." }, command: "/karaoke" },
      { title: { en: "Switch them off", de: "Text ausschalten" }, body: { en: "The same command again ends it.", de: "Derselbe Befehl noch einmal, und es ist vorbei." }, command: "/karaoke" },
    ],
    talk: [
      { who: "Kaya", command: "/karaoke" },
      { bot: { en: "Karaoke is on. /karaoke ends it again.", de: "Karaoke ist an. /karaoke beendet es wieder." } },
      { who: "Noah", says: { en: "I'll do the tambourine.", de: "Ich mach das Tamburin." } },
    ],
    details: [
      { title: { en: "Before and after", de: "Davor und danach" }, body: { en: "You see the line before in small letters and the next three below. So nobody walks into the chorus unprepared.", de: "Die vorige Zeile steht klein darüber, die nächsten drei darunter. So stolpert niemand unvorbereitet in den Refrain." } },
      { title: { en: "Singing over Discord lags", de: "Singen über Discord hinkt" }, body: { en: "Every voice needs a moment to reach the others. One after the other sounds better than all at once.", de: "Jede Stimme braucht einen Moment bis zu den anderen. Nacheinander klingt es besser als im Chor." } },
      { title: { en: "Large on the screen", de: "Groß auf dem Bildschirm" }, body: { en: "If you sit in one room, the party view on the television is better. It shows the same lyrics for the sofa.", de: "Sitzt ihr im selben Zimmer, nehmt die Partyansicht auf dem Fernseher. Sie zeigt denselben Text fürs Sofa." } },
    ],
    questions: [
      { q: { en: "Is the singing voice removed from the song?", de: "Wird der Gesang aus dem Lied entfernt?" }, a: { en: "No. For that you search for the title together with the word “instrumental” or “karaoke”.", de: "Nein. Such dafür nach dem Titel zusammen mit dem Wort „Instrumental“ oder „Karaoke“." } },
      { q: { en: "The bot finds no lyrics. Why?", de: "Der Bot findet keinen Text. Warum?" }, a: { en: "It needs lyrics with times, and those do not exist for every song. Another version of the same song sometimes helps.", de: "Er braucht einen Text mit Zeiten, und den gibt es nicht zu jedem Lied. Manchmal hilft eine andere Version desselben Lieds." } },
    ],
    articles: ["karaoke-night", "how-lyrics-know-the-time"],
    next: ["lyrics", "party", "quiz"],
  },
  {
    slug: "party",
    group: "evenings",
    scene: "crowd",
    shot: "party",
    name: { en: "Party view", de: "Partyansicht" },
    title: { en: "Finally the television is good for something.", de: "Endlich taugt der Fernseher zu etwas." },
    tile: { en: "Cover, lyrics and light on the big screen.", de: "Cover, Liedtext und Licht auf dem großen Bildschirm." },
    intro: {
      en: "The party view fills a whole screen with what is playing: the cover, the lyrics and light in the colours of the song. It runs in the browser, so all you need is a television or monitor that can open one.",
      de: "Die Partyansicht füllt einen ganzen Bildschirm mit dem, was läuft: Cover, Liedtext und Licht in den Farben des Lieds. Sie läuft im Browser, also reicht ein Fernseher oder Monitor, der einen öffnen kann.",
    },
    plan: "free",
    steps: [
      { title: { en: "Open the player", de: "Player öffnen" }, body: { en: "In the Control Panel, on the device that hangs on the big screen.", de: "Im Control Panel, auf dem Gerät, das am großen Bildschirm hängt." } },
      { title: { en: "Press “Party view”", de: "Auf „Partyansicht“ drücken" }, body: { en: "The link sits next to the voice channel, above the title.", de: "Der Link sitzt neben dem Sprachkanal, über dem Titel." } },
      { title: { en: "Show the code", de: "Code zeigen" }, body: { en: "If the page for members is on, a QR code appears. Guests scan it and see the queue on their phone.", de: "Ist die Seite für Mitglieder an, erscheint ein QR-Code. Gäste scannen ihn und sehen die Warteschlange auf dem Handy." } },
    ],
    details: [
      { title: { en: "Colours of the cover", de: "Farben des Covers" }, body: { en: "The light follows the cover. If you prefer one colour for everything, choose it under “Name and look” with “Light in the player”.", de: "Das Licht richtet sich nach dem Cover. Willst du immer dieselbe Farbe, stellst du das unter „Name und Aussehen“ bei „Licht im Player“ um." } },
      { title: { en: "The screen stays awake", de: "Der Bildschirm bleibt wach" }, body: { en: "The page asks the device not to go to sleep. If it does not listen, you get a hint to change that in its settings.", de: "Die Seite bittet das Gerät, nicht einzuschlafen. Hört es nicht, bekommst du einen Hinweis, das in den Einstellungen umzustellen." } },
      { title: { en: "The sound comes from Discord", de: "Der Ton kommt aus Discord" }, body: { en: "The party view only shows. For the loudspeaker somebody has to sit in the voice channel with a device.", de: "Die Partyansicht zeigt nur. Für die Box muss jemand mit einem Gerät im Sprachkanal sitzen." } },
    ],
    questions: [
      { q: { en: "Can strangers open the page?", de: "Können Fremde die Seite öffnen?" }, a: { en: "No. You have to be signed in and be on this Discord server.", de: "Nein. Man muss angemeldet und auf diesem Discord-Server sein." } },
      { q: { en: "Can guests request songs with the code?", de: "Können Gäste mit dem Code Lieder wünschen?" }, a: { en: "Yes, if you allow “Request songs and vote” under “Rights and DJs”. They have to sit in a voice channel for that.", de: "Ja, wenn du unter „Rechte und DJs“ „Lieder wünschen und abstimmen“ erlaubst. Sie müssen dafür in einem Sprachkanal sitzen." } },
    ],
    articles: ["party-on-the-tv", "first-music-evening"],
    next: ["member-page", "lyrics", "look"],
  },
]
