/** Functions around collecting songs. */
import type { FunctionPage } from "../types"

export const COLLECTING: FunctionPage[] = [
  {
    slug: "playlists",
    group: "listen",
    scene: "shelf",
    shot: "playlists",
    name: { en: "Playlists", de: "Playlists" },
    title: { en: "Keep the evening for next time.", de: "Heb dir den Abend auf." },
    tile: { en: "Save songs, bring lists along, edit them together.", de: "Lieder speichern, Listen mitbringen, zusammen bearbeiten." },
    intro: {
      en: "Some queues are too good to be thrown away. You save them under a name and load them again next Friday. Playlists belong to the server, so everybody has something of them.",
      de: "Manche Warteschlangen sind zu schade zum Wegwerfen. Du speicherst sie unter einem Namen und lädst sie nächsten Freitag wieder. Playlists gehören dem Server, also haben alle etwas davon.",
    },
    plan: "starter",
    planNote: { en: "Starter keeps 50 playlists, from Pro on there is no limit. In Free you put the link of a playlist behind /play. That plays it, but does not save it.", de: "Starter fasst 50 Playlists, ab Pro gibt es keine Grenze. In Free setzt du den Link einer Playlist hinter /play. Das spielt sie ab, speichert sie aber nicht." },
    steps: [
      { title: { en: "Save what is playing", de: "Speichern, was läuft" }, body: { en: "You need the right “Manage Server” for it. Take a short name, you will type it more often.", de: "Dafür brauchst du das Recht „Server verwalten“. Nimm einen kurzen Namen, du tippst ihn noch öfter." }, command: "/playlist save" },
      { title: { en: "Fetch the bot", de: "Bot holen" }, body: { en: "Loading only works once it sits in the voice channel.", de: "Laden geht erst, wenn er im Sprachkanal sitzt." }, command: "/connect" },
      { title: { en: "Load it again", de: "Wieder laden" }, body: { en: "All songs go to the end of the queue.", de: "Alle Lieder kommen ans Ende der Warteschlange." }, command: "/playlist load" },
    ],
    talk: [
      { who: "Kaya", command: "/playlist save friday" },
      { bot: { en: "32 songs saved as friday.", de: "32 Lieder als friday gespeichert." } },
      { who: "Jonas", says: { en: "Even the one with the bagpipes?", de: "Auch das mit dem Dudelsack?" } },
    ],
    details: [
      { title: { en: "Bring one along", de: "Eine mitbringen" }, body: { en: "In the Control Panel you paste the link of a public playlist and get it with all its songs. Which services work right now is written next to the field.", de: "Im Control Panel fügst du den Link einer öffentlichen Playlist ein und bekommst sie mit allen Liedern. Welche Dienste gerade gehen, steht neben dem Feld." } },
      { title: { en: "One that follows along", de: "Eine, die mitläuft" }, body: { en: "/playlist sync links a list from another service. With “Keep playlists up to date” switched on, it is fetched afresh every time you load it. If you change it here by hand, that ends.", de: "/playlist sync verknüpft eine Liste von einem anderen Dienst. Ist „Playlists aktuell halten“ an, wird sie bei jedem Laden neu geholt. Änderst du hier etwas von Hand, hört das auf." } },
      { title: { en: "Editing together", de: "Zusammen bearbeiten" }, body: { en: "Everybody with access to the panel may add and drag songs. Below the list you see who changed what last.", de: "Alle mit Zugang zum Panel dürfen Lieder hinzufügen und verschieben. Dabei steht, wer zuletzt was geändert hat." } },
      { title: { en: "Pass it on", de: "Weitergeben" }, body: { en: "“Share” makes a code. With it, another server copies the list as it is now. The code lasts 30 days.", de: "„Teilen“ macht einen Code. Damit kopiert ein anderer Server die Liste, so wie sie jetzt ist. Der Code hält 30 Tage." } },
    ],
    questions: [
      { q: { en: "How many songs fit into a playlist?", de: "Wie viele Lieder passen in eine Playlist?" }, a: { en: "In the Control Panel up to 2,000. That is about five days without sleep.", de: "Im Control Panel bis zu 2.000. Das sind rund fünf Tage ohne Schlaf." } },
      { q: { en: "Can everybody load a playlist?", de: "Darf jeder eine Playlist laden?" }, a: { en: "Everybody, unless you have DJ roles or leave adding songs to a vote. Then it takes a DJ, because a whole list is not put to the vote.", de: "Ja, außer ihr habt DJ-Rollen oder lasst übers Hinzufügen abstimmen. Dann braucht es einen DJ, denn über eine ganze Liste wird nicht abgestimmt." } },
      { q: { en: "Can I make a playlist out of an evening afterwards?", de: "Kann ich aus einem Abend nachträglich eine Playlist machen?" }, a: { en: "Yes, from Starter on in the history, as long as the songs are among the last 500.", de: "Ja, ab Starter im Verlauf, solange die Lieder zu den letzten 500 gehören." } },
    ],
    articles: ["a-study-room-that-stays-open", "moving-from-groovy-rythm", "what-was-that-song"],
    next: ["schedule", "history", "moving"],
  },
  {
    slug: "favorites",
    group: "listen",
    scene: "stars",
    name: { en: "Favourites", de: "Favoriten" },
    title: { en: "A heart is enough to remember it.", de: "Zum Merken reicht ein Herz." },
    tile: { en: "Your own songs, on every server.", de: "Deine eigenen Lieder, auf jedem Server dabei." },
    intro: {
      en: "Below every song there is a heart. Press it, and the song goes into your own collection. It belongs to you and not to the server, so it comes along when you visit somebody else.",
      de: "Unter jedem Lied sitzt ein Herz. Drück drauf, und das Lied landet in deiner Sammlung. Die gehört dir und nicht dem Server, also kommt sie mit, wenn du woanders zu Gast bist.",
    },
    plan: "free",
    steps: [
      { title: { en: "Press the heart", de: "Herz drücken" }, body: { en: "It sits below the player message in Discord. Only you see the answer.", de: "Es sitzt unter der Player-Nachricht in Discord. Die Antwort siehst nur du." } },
      { title: { en: "Look through them", de: "Durchsehen" }, body: { en: "This list, too, is shown to nobody but you.", de: "Auch diese Liste bekommt außer dir niemand zu Gesicht." }, command: "/favorites list" },
      { title: { en: "Play them", de: "Abspielen" }, body: { en: "Without a song all of them go into the queue. Fair warning to the others is a matter of politeness.", de: "Ohne Angabe kommen alle in die Warteschlange. Die anderen vorher zu warnen, ist eine Frage der Höflichkeit." }, command: "/favorites play" },
    ],
    talk: [
      { bot: { en: "Playing now", de: "Läuft jetzt" }, body: { en: "Rooftop Static by Mono Fields", de: "Rooftop Static von Mono Fields" } },
      { who: "Mila", says: { en: "Who added that? I need it.", de: "Von wem ist das denn? Das brauche ich." } },
      { bot: { en: "Saved to your favorites.", de: "Bei deinen Favoriten gespeichert." } },
    ],
    details: [
      { title: { en: "Room for 500", de: "Platz für 500" }, body: { en: "After that you have to part with one. /favorites remove takes out a single song.", de: "Danach musst du dich von einem trennen. /favorites remove nimmt ein einzelnes Lied heraus." } },
      { title: { en: "Private, really", de: "Wirklich privat" }, body: { en: "Your list appears in no statistics of the server. Whoever runs the server does not see it either.", de: "Deine Liste taucht in keiner Statistik des Servers auf. Auch wer den Server betreibt, sieht sie nicht." } },
      { title: { en: "Gone means gone", de: "Weg heißt weg" }, body: { en: "/favorites clear deletes the whole collection. The bot asks once more beforehand.", de: "/favorites clear löscht die ganze Sammlung. Der Bot fragt vorher noch einmal nach." } },
    ],
    questions: [
      { q: { en: "Favourite or playlist, what is the difference?", de: "Favorit oder Playlist, was ist der Unterschied?" }, a: { en: "Favourites belong to one person and cost nothing. Playlists belong to the server and start with Starter.", de: "Favoriten gehören einer Person und kosten nichts. Playlists gehören dem Server und beginnen mit Starter." } },
      { q: { en: "Do my favourites count against the limits of a server?", de: "Gelten für meine Favoriten die Grenzen des Servers?" }, a: { en: "As soon as you play them, yes. If the queue is full or a song is blocked there, it stays outside.", de: "Sobald du sie abspielst, ja. Ist die Warteschlange voll oder ein Lied dort gesperrt, bleibt es draußen." } },
    ],
    articles: ["the-heart-below-the-song"],
    next: ["playlists", "history", "greeting"],
  },
]
