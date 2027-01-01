/** Answers of the bot in words. */
import type { Track } from "@/components/panel/use-music"
import { ApiError } from "@/lib/api-client"

type Vote = { missing: number; voted: boolean }

export type MemberState = {
  server: string
  playing: boolean
  paused: boolean
  position: number
  nowPlaying: Track | null
  queue: Track[]
  queueLength: number
  inVoice: boolean
  listening: boolean
  mayRequest: boolean
  requestByVote: boolean
  mayVote: boolean
  skip: Vote | null
  votes: Array<Vote & { id: string; kind: "add" | "sort"; label: string }>
}

export const POLL = 5000

export const WORDS: Record<string, { en: string; de: string }> = {
  members_look_only: { en: "On this server you can only look.", de: "Auf diesem Server kannst du nur zuschauen." },
  add_dj_only: { en: "Only DJs add songs here.", de: "Lieder fügen hier nur DJs hinzu." },
  skip_dj_only: { en: "Only DJs skip songs here.", de: "Lieder überspringen hier nur DJs." },
  join_voice: { en: "Join a voice channel in Discord first.", de: "Geh zuerst in Discord in einen Sprachkanal." },
  join_channel: { en: "Join the voice channel of the bot to vote.", de: "Zum Abstimmen musst du im Sprachkanal des Bots sein." },
  nothing_found: { en: "Nothing found. Try another title or a link.", de: "Nichts gefunden. Versuch einen anderen Titel oder einen Link." },
  nothing_playing: { en: "Nothing is playing right now.", de: "Gerade läuft nichts." },
  not_connected: { en: "The bot is not in a voice channel.", de: "Der Bot ist in keinem Sprachkanal." },
  song_too_long: { en: "This song is too long for this server.", de: "Dieses Lied ist zu lang für diesen Server." },
  person_limit: { en: "You already have as many songs in the queue as one person may have.", de: "Du hast schon so viele Lieder in der Warteschlange, wie eine Person haben darf." },
  queue_full: { en: "The queue is full.", de: "Die Warteschlange ist voll." },
  youtube_off: { en: "Nothing is played from YouTube at the moment. Search for the title or take a link from SoundCloud.", de: "Von YouTube wird gerade nichts gespielt. Such nach dem Titel oder nimm einen Link von SoundCloud." },
  source_not_in_plan: { en: "This server cannot play songs from this source.", de: "Lieder aus dieser Quelle kann dieser Server nicht spielen." },
  missing_permission: { en: "The bot may not join or speak in your channel.", de: "Der Bot darf deinen Kanal nicht betreten oder dort nicht sprechen." },
  vote_over: { en: "This vote is already over.", de: "Diese Abstimmung ist schon vorbei." },
  too_many_requests: { en: "That was a lot at once. Try again in a minute.", de: "Das war viel auf einmal. Versuch es in einer Minute noch einmal." },
}

export const codeOf = (failure: unknown) => (failure instanceof ApiError ? failure.message : "")
