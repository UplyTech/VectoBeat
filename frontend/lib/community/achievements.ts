import type { Words } from "../i18n/translate"

/**
 * Every achievement there is. A new one needs one entry here; page, profile, points and the
 * messages of the bot follow. `count` names a number from achievement-store.ts.
 */
export const CATEGORIES = {
  music: { shape: "record", title: { en: "Music", de: "Musik" } },
  server: { shape: "patch", title: { en: "Server", de: "Server" } },
  community: { shape: "pin", title: { en: "Community", de: "Community" } },
  evening: { shape: "ticket", title: { en: "Special evenings", de: "Besondere Abende" } },
} as const satisfies Record<string, { shape: string; title: Words }>
export type Category = keyof typeof CATEGORIES
export type Shape = (typeof CATEGORIES)[Category]["shape"]

export type Motif =
  | "note" | "heart" | "globe" | "moon" | "speaker" | "clock" | "calendar" | "mic" | "repeat" | "door"
  | "bubble" | "tick" | "bulb" | "hand" | "friends" | "shelf" | "crown" | "party" | "skull" | "phoenix" | "firework"

/** Numbers that are known about a person or a server. */
export type PersonCounts = Record<"songs" | "favorites" | "servers" | "answers" | "solutions" | "threads" | "ideasDone" | "ideaVotes" | "friends" | "shelf" | "playlistWins" | "nightAnswers" | "lateAnswers" | "secondTry" | "tests" | "translations", number>
export type ServerCounts = Record<"songs" | "hours" | "evenings" | "artists" | "nightSongs" | "repeats" | "newYear" | "parties" | "serverOfMonth" | "launch", number>

type Common = { id: string; category: Category; motif: Motif; title: Words; /** What to do for it. `{}` is the number. */ how: Words; /** The same for a step of 1. */ one?: Words; steps: readonly number[]; secret?: true; reward?: Reward }
export type Achievement = Common & ({ of: "person"; count: keyof PersonCounts } | { of: "server"; count: keyof ServerCounts })
export type Reward = { /** Record for the player and the profile, with the level it comes at. */ record?: [RecordId, number]; /** Role on our Discord server, a key of COMMUNITY_ROLES. */ role?: [string, number] }

/** Records people can put on their player. The first one is there from the start. */
export const RECORDS = {
  black: { title: { en: "Black", de: "Schwarz" }, disc: "#151217", groove: "#2c2730", label: ["#ff8a1e", "#6d3bd1"] },
  bronze: { title: { en: "Bronze", de: "Bronze" }, disc: "#8a4b22", groove: "#b46f3f", label: ["#2a1204", "#5a2c10"] },
  silver: { title: { en: "Silver", de: "Silber" }, disc: "#9aa0a8", groove: "#c9ced4", label: ["#1d2025", "#454b55"] },
  gold: { title: { en: "Gold", de: "Gold" }, disc: "#c8921b", groove: "#f0c65a", label: ["#2a1c02", "#6b4a08"] },
  platinum: { title: { en: "Platinum", de: "Platin" }, disc: "#cfd9e6", groove: "#f3f7fc", label: ["#6d3bd1", "#2a1156"] },
  night: { title: { en: "Night shift", de: "Nachtschicht" }, disc: "#1b1244", groove: "#4a33a8", label: ["#f4efff", "#a98cff"] },
  heart: { title: { en: "Red vinyl", de: "Rotes Vinyl" }, disc: "#a3162b", groove: "#d83a52", label: ["#fff0e2", "#ffb07a"] },
  first: { title: { en: "First pressing", de: "Erstpressung" }, disc: "#efe3d0", groove: "#cdbb9f", label: ["#ff8a1e", "#2a1156"] },
  splatter: { title: { en: "Orange splash", de: "Orange gespritzt" }, disc: "#e8740c", groove: "#ffb05e", label: ["#2a1156", "#6d3bd1"] },
} as const satisfies Record<string, { title: Words; disc: string; groove: string; label: readonly [string, string] }>
export type RecordId = keyof typeof RECORDS

export const LEVELS = [
  { id: "bronze", title: { en: "Bronze", de: "Bronze" } },
  { id: "silver", title: { en: "Silver", de: "Silber" } },
  { id: "gold", title: { en: "Gold", de: "Gold" } },
  { id: "platinum", title: { en: "Platinum", de: "Platin" } },
] as const satisfies ReadonlyArray<{ id: string; title: Words }>

export const ACHIEVEMENTS: readonly Achievement[] = [
  // Music, for people who let their songs be counted
  { id: "songs", of: "person", category: "music", motif: "note", count: "songs", steps: [10, 100, 500, 2000], title: { en: "On the decks", de: "Am Plattenteller" }, how: { en: "Add {} songs", de: "{} Lieder hinzufügen" }, reward: { record: ["bronze", 1], role: ["songs-gold", 3] } },
  { id: "favorites", of: "person", category: "music", motif: "heart", count: "favorites", steps: [5, 25, 100, 300], title: { en: "Heartbeat", de: "Herzklopfen" }, how: { en: "Keep {} favourite songs", de: "{} Lieblingslieder merken" }, reward: { record: ["heart", 2] } },
  { id: "servers", of: "person", category: "music", motif: "globe", count: "servers", steps: [2, 4, 7, 12], title: { en: "On tour", de: "Auf Tour" }, how: { en: "Add songs on {} servers", de: "Auf {} Servern Lieder hinzufügen" } },
  // Server
  { id: "server-songs", of: "server", category: "server", motif: "speaker", count: "songs", steps: [100, 1000, 5000, 20000], title: { en: "Turned up", de: "Aufgedreht" }, how: { en: "{} songs on your server", de: "{} Lieder auf eurem Server" }, reward: { record: ["silver", 2] } },
  { id: "server-hours", of: "server", category: "server", motif: "clock", count: "hours", steps: [10, 100, 500, 2000], title: { en: "Long player", de: "Langspielplatte" }, how: { en: "{} hours of music together", de: "{} Stunden Musik zusammen" }, reward: { record: ["gold", 3] } },
  { id: "server-evenings", of: "server", category: "server", motif: "calendar", count: "evenings", steps: [5, 30, 100, 365], title: { en: "Regulars", de: "Stammgäste" }, how: { en: "Music on {} days", de: "An {} Tagen Musik" } },
  { id: "server-artists", of: "server", category: "server", motif: "mic", count: "artists", steps: [25, 100, 300, 1000], title: { en: "Colourful line-up", de: "Buntes Programm" }, how: { en: "Hear {} different artists", de: "{} verschiedene Künstler hören" } },
  { id: "server-night", of: "server", category: "server", motif: "moon", count: "nightSongs", steps: [50], secret: true, title: { en: "Night shift", de: "Nachtschicht" }, how: { en: "{} songs between three and six in the morning", de: "{} Lieder zwischen drei und sechs Uhr morgens" }, reward: { record: ["night", 1] } },
  { id: "server-repeat", of: "server", category: "server", motif: "repeat", count: "repeats", steps: [100], secret: true, title: { en: "Scratched record", de: "Kratzer in der Platte" }, how: { en: "Play the same song {} times", de: "Dasselbe Lied {}-mal spielen" } },
  // Community
  { id: "answers", of: "person", category: "community", motif: "bubble", count: "answers", steps: [1, 10, 50, 200], title: { en: "Has a say", de: "Redet mit" }, how: { en: "Write {} answers in the forum", de: "{} Antworten im Forum schreiben" }, one: { en: "Write an answer in the forum", de: "Eine Antwort im Forum schreiben" } },
  { id: "solutions", of: "person", category: "community", motif: "tick", count: "solutions", steps: [1, 5, 25, 100], title: { en: "That helped", de: "Hat geholfen" }, how: { en: "Give the best answer {} times", de: "{}-mal die beste Antwort geben" }, one: { en: "Give the best answer once", de: "Einmal die beste Antwort geben" }, reward: { record: ["platinum", 3], role: ["solutions-gold", 3] } },
  { id: "ideas", of: "person", category: "community", motif: "bulb", count: "ideasDone", steps: [1, 3, 10, 25], title: { en: "Good idea", de: "Gute Idee" }, how: { en: "{} of your ideas are built", de: "{} deiner Ideen sind gebaut" }, one: { en: "One of your ideas is built", de: "Eine deiner Ideen ist gebaut" }, reward: { record: ["splatter", 1] } },
  { id: "votes", of: "person", category: "community", motif: "hand", count: "ideaVotes", steps: [5, 25, 75, 200], title: { en: "Show of hands", de: "Hand hoch" }, how: { en: "Vote for {} ideas", de: "Für {} Ideen stimmen" } },
  { id: "friends", of: "person", category: "community", motif: "friends", count: "friends", steps: [1, 5, 15, 40], title: { en: "Not alone", de: "Nicht allein" }, how: { en: "Make {} friends here", de: "{} Freunde hier haben" }, one: { en: "Make a friend here", de: "Einen Freund hier haben" } },
  { id: "shelf", of: "person", category: "community", motif: "shelf", count: "shelf", steps: [12], title: { en: "Full shelf", de: "Volles Regal" }, how: { en: "Put {} records on your profile", de: "{} Platten in dein Profil stellen" } },
  { id: "night-answer", of: "person", category: "community", motif: "skull", count: "nightAnswers", steps: [1], secret: true, title: { en: "Cannot sleep", de: "Kann nicht schlafen" }, how: { en: "Help somebody between three and five in the morning", de: "Zwischen drei und fünf Uhr morgens jemandem helfen" } },
  { id: "late-answer", of: "person", category: "community", motif: "phoenix", count: "lateAnswers", steps: [1], secret: true, title: { en: "Better late", de: "Lieber spät" }, how: { en: "Solve a question that had been waiting for a month", de: "Eine Frage lösen, die einen Monat gewartet hat" } },
  { id: "second-try", of: "person", category: "community", motif: "bulb", count: "secondTry", steps: [1], secret: true, title: { en: "Now more than ever", de: "Jetzt erst recht" }, how: { en: "One idea declined, the next one built", de: "Eine Idee abgelehnt, die nächste gebaut" } },
  { id: "tester", of: "person", category: "community", motif: "bulb", count: "tests", steps: [1], title: { en: "Tried it first", de: "Zuerst probiert" }, how: { en: "Test new things with us before everybody else", de: "Neues vor allen anderen mit uns testen" }, reward: { role: ["tester", 1] } },
  { id: "translator", of: "person", category: "community", motif: "globe", count: "translations", steps: [1, 50, 250, 1000], title: { en: "Many tongues", de: "Viele Sprachen" }, how: { en: "Translate {} texts into your language as a translator", de: "Als Übersetzer {} Texte in deine Sprache übersetzen" }, one: { en: "Translate a text into your language as a translator", de: "Als Übersetzer einen Text in deine Sprache übersetzen" } },
  // Special evenings
  { id: "playlist-week", of: "person", category: "evening", motif: "crown", count: "playlistWins", steps: [1], title: { en: "Playlist of the week", de: "Playlist der Woche" }, how: { en: "Win the vote with your playlist", de: "Mit deiner Playlist die Abstimmung gewinnen" } },
  { id: "party", of: "server", category: "evening", motif: "party", count: "parties", steps: [1], title: { en: "Listening party", de: "Hörparty" }, how: { en: "Take part in a listening party", de: "Bei einer Hörparty mitmachen" } },
  { id: "server-month", of: "server", category: "evening", motif: "crown", count: "serverOfMonth", steps: [1], title: { en: "Server of the month", de: "Server des Monats" }, how: { en: "Be chosen as server of the month", de: "Server des Monats werden" } },
  { id: "launch", of: "server", category: "evening", motif: "firework", count: "launch", steps: [1], title: { en: "There from the start", de: "Von Anfang an dabei" }, how: { en: "Be one of the first hundred servers", de: "Einer der ersten hundert Server sein" }, reward: { record: ["first", 1] } },
  { id: "new-year", of: "server", category: "evening", motif: "firework", count: "newYear", steps: [1], secret: true, title: { en: "Into the new year", de: "Ins neue Jahr" }, how: { en: "Hear music on New Year's Eve", de: "An Silvester Musik hören" } },
]

export const findAchievement = (id: string) => ACHIEVEMENTS.find((entry) => entry.id === id)

/** Level that a number reaches: 0 is none. An achievement with one step has only level 1. */
export const levelOf = (entry: Pick<Achievement, "steps">, count: number) => entry.steps.filter((step) => count >= step).length

/** What to do for a level, in every language. Put the number in with `fillStep`. */
export const taskOf = (entry: Pick<Achievement, "steps" | "how" | "one">, level: number): Words => (entry.one && entry.steps[level - 1] === 1 ? entry.one : entry.how)
export const fillStep = (words: string, step: number, locale = "en-GB") => words.replace("{}", step.toLocaleString(locale))

/** Look of a level. With one step only it is always gold. */
export const metalOf = (entry: Pick<Achievement, "steps">, level: number) => (level < 1 ? null : entry.steps.length === 1 ? LEVELS[2].id : LEVELS[level - 1].id)

/** Levels reached with these numbers, as achievement ID and level. */
export const reached = (of: "person" | "server", counts: Partial<Record<string, number>>) =>
  ACHIEVEMENTS.filter((entry) => entry.of === of)
    .map((entry) => ({ id: entry.id, level: levelOf(entry, counts[entry.count] ?? 0) }))
    .filter((entry) => entry.level > 0)

/** Records that come with the unlocked levels, of the person and of the servers they are on. */
export const recordsFor = (unlocked: Array<{ id: string; level: number }>): RecordId[] => [
  "black",
  ...ACHIEVEMENTS.flatMap((entry) => {
    const reward = entry.reward?.record
    return reward && unlocked.some((own) => own.id === entry.id && own.level >= reward[1]) ? [reward[0] as RecordId] : []
  }),
]
