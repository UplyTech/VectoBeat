import type { SceneId } from "@/components/blog/scenes"
import type { PropName } from "@/components/site/prop-3d"
import type { MembershipTier } from "./memberships"

type Words = { en: string; de: string }
export type UseCase = {
  slug: string
  object: PropName
  scene: SceneId
  title: Words
  intro: Words
  evening: Array<{ time: string; title: Words; body: Words; command?: string }>
  setup: Array<{ command: string; why: Words }>
  plan: MembershipTier
  planWhy: Words
}

export const USE_CASES: UseCase[] = [
  {
    slug: "gaming",
    object: "gamepad",
    scene: "gaming",
    title: { en: "The lobby has a soundtrack now.", de: "Die Lobby hat jetzt einen Soundtrack." },
    intro: { en: "Music between rounds, quieter in the match, louder after the win. And nobody has to leave the game for it.", de: "Musik zwischen den Runden, leiser im Match, lauter nach dem Sieg. Und niemand muss dafür aus dem Spiel." },
    evening: [
      { time: "19:58", title: { en: "Three are waiting", de: "Drei warten schon" }, body: { en: "The first one types /play. The bot joins the voice channel and starts.", de: "Der Erste tippt /play. Der Bot kommt in den Sprachkanal und legt los." }, command: "/play" },
      { time: "20:15", title: { en: "The match begins", de: "Das Match beginnt" }, body: { en: "You turn it down for everyone with one command. The callouts stay clear.", de: "Mit einem Befehl machst du es für alle leiser. Die Ansagen bleiben verständlich." }, command: "/volume 30" },
      { time: "21:40", title: { en: "Win", de: "Sieg" }, body: { en: "Volume up, everyone adds a song, the queue is full until midnight.", de: "Lautstärke hoch, jeder legt ein Lied nach, die Warteschlange reicht bis Mitternacht." }, command: "/volume 100" },
      { time: "23:55", title: { en: "Same again on Friday", de: "Freitag wieder" }, body: { en: "You save the evening as a playlist and load it next time.", de: "Du speicherst den Abend als Playlist und lädst ihn beim nächsten Mal." }, command: "/playlist save friday" },
    ],
    setup: [
      { command: "/dj add-role @Squad", why: { en: "Only your squad skips and stops.", de: "Nur dein Squad überspringt und stoppt." } },
      { command: "/profile set-volume 60", why: { en: "Always starts at a level you can talk over.", de: "Startet immer so, dass man sich noch versteht." } },
      { command: "/loop Queue", why: { en: "The queue starts again when it is through.", de: "Ist die Warteschlange durch, fängt sie von vorn an." } },
    ],
    plan: "free",
    planWhy: { en: "Up to 100 songs in the queue are enough for a long evening.", de: "Bis zu 100 Lieder in der Warteschlange reichen für einen langen Abend." },
  },
  {
    slug: "study",
    object: "lamp",
    scene: "desk",
    title: { en: "Studying together, without talking.", de: "Zusammen lernen, ohne zu reden." },
    intro: { en: "An open voice channel, soft music, everyone at their own desk. It works in the exam phase and on an ordinary Tuesday.", de: "Ein offener Sprachkanal, leise Musik, jeder am eigenen Schreibtisch. Das hilft in der Prüfungsphase und an einem normalen Dienstag." },
    evening: [
      { time: "09:00", title: { en: "Load the quiet list", de: "Die ruhige Liste laden" }, body: { en: "One of you starts the study playlist. No one has to look for songs.", de: "Einer von euch startet die Lern-Playlist. Niemand muss Lieder suchen." }, command: "/playlist load focus" },
      { time: "09:01", title: { en: "Let it run", de: "Laufen lassen" }, body: { en: "The queue repeats. The bot plays on, even if someone leaves.", de: "Die Warteschlange wiederholt sich. Der Bot spielt weiter, auch wenn jemand geht." }, command: "/loop Queue" },
      { time: "10:30", title: { en: "Break", de: "Pause" }, body: { en: "Music off, talk for ten minutes, music on.", de: "Musik aus, zehn Minuten reden, Musik an." }, command: "/pause" },
      { time: "13:00", title: { en: "Done", de: "Fertig" }, body: { en: "The last one says stop. Or nobody does.", de: "Der Letzte sagt Stopp. Oder keiner." }, command: "/stop" },
    ],
    setup: [
      { command: "/profile set-volume 35", why: { en: "Quiet from the first second.", de: "Leise ab der ersten Sekunde." } },
      { command: "/profile set-mastering", why: { en: "A little more bass and treble, for small headphones.", de: "Etwas mehr Bass und Höhen, gut für kleine Kopfhörer." } },
      { command: "/playlist save focus", why: { en: "Your list stays, for tomorrow as well.", de: "Eure Liste bleibt, auch für morgen." } },
    ],
    plan: "starter",
    planWhy: { en: "With Starter you save playlists and load them in one go.", de: "Mit Starter speicherst du Playlists und lädst sie in einem Rutsch." },
  },
  {
    slug: "creators",
    object: "cassette",
    scene: "crowd",
    title: { en: "Your community picks the music.", de: "Deine Community macht die Musik." },
    intro: { en: "A watch party, an after-show, a Q&A. Your viewers add songs, your moderators decide what plays.", de: "Watchparty, Aftershow, Fragerunde. Deine Zuschauer wünschen sich Lieder, deine Mods entscheiden, was läuft." },
    evening: [
      { time: "18:00", title: { en: "Before the stream", de: "Vor dem Stream" }, body: { en: "You fill the queue with your intro playlist.", de: "Du füllst die Warteschlange mit deiner Intro-Playlist." }, command: "/playlist load intro" },
      { time: "18:30", title: { en: "Doors open", de: "Einlass" }, body: { en: "Everyone may add songs. The bot shows who wanted what.", de: "Alle dürfen Lieder hinzufügen. Der Bot zeigt, wer sich was gewünscht hat." }, command: "/play" },
      { time: "19:10", title: { en: "One does not fit", de: "Einer passt nicht" }, body: { en: "A moderator removes it. Discord and the Control Panel both work.", de: "Ein Mod nimmt ihn heraus. Das geht in Discord und im Control Panel." }, command: "/remove 4" },
      { time: "22:00", title: { en: "The day after", de: "Am Tag danach" }, body: { en: "The statistics show how many were listening and which songs ran.", de: "Die Statistik zeigt, wie viele zugehört haben und welche Lieder liefen." } },
    ],
    setup: [
      { command: "/dj add-role @Mods", why: { en: "Your team has the last word.", de: "Dein Team hat das letzte Wort." } },
      { command: "/settings queue-limit 200", why: { en: "Room for many requests, but not endless.", de: "Platz für viele Wünsche, aber nicht endlos." } },
      { command: "/settings collaborative", why: { en: "Everyone may add songs.", de: "Alle dürfen Lieder hinzufügen." } },
    ],
    plan: "pro",
    planWhy: { en: "Pro brings actions by schedule, exports and the API for your overlay.", de: "Pro bringt Aktionen nach Zeitplan, Exporte und die API für dein Overlay." },
  },
]

export const findUseCase = (slug: string) => USE_CASES.find((entry) => entry.slug === slug)
