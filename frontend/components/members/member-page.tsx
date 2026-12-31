"use client"

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import Link from "next/link"
import { Check, SkipForward, ThumbsUp, Tv } from "lucide-react"
import { Notice, PlainPage } from "./plain-page"
import { useSession } from "./use-session"
import { Waiting } from "@/components/trouble/waiting"
import { Cover } from "@/components/panel/cover"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import { clock, type Track } from "@/components/panel/use-music"
import { ApiError } from "@/lib/api-client"
import { useText } from "@/lib/ui-language"

type Vote = { missing: number; voted: boolean }
type MemberState = {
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

const POLL = 5000
const WORDS: Record<string, { en: string; de: string }> = {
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
const codeOf = (failure: unknown) => (failure instanceof ApiError ? failure.message : "")

/** /s/<server>: what is playing, the queue, one song request, votes. */
export function MemberPage({ guildId }: { guildId: string }) {
  const text = useText()
  const session = useSession()
  const ask = usePanelRequest()
  const [state, setState] = useState<MemberState | null>(null)
  const [closed, setClosed] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)
  const [position, setPosition] = useState(0)
  const since = useRef(0)
  const signedIn = typeof session === "object" && session !== null

  const send = useCallback(async <R,>(action: string, data?: Record<string, string>) => (await ask<{ result: R }>("/api/members", { method: "POST", data: { guildId, action, data } })).result, [ask, guildId])
  const load = useCallback(async () => {
    try {
      setState(await send<MemberState>("state"))
      since.current = performance.now()
      setClosed(null)
    } catch (failure) {
      setClosed(codeOf(failure) || "bot_unreachable")
    }
  }, [send])

  useEffect(() => {
    if (!signedIn) return
    void load()
    const poll = window.setInterval(() => document.visibilityState === "visible" && void load(), POLL)
    return () => window.clearInterval(poll)
  }, [signedIn, load])
  useEffect(() => {
    setPosition(state?.position ?? 0)
    if (!state?.nowPlaying || state.paused) return
    const end = state.nowPlaying.duration
    const tick = window.setInterval(() => setPosition(Math.min(end, state.position + performance.now() - since.current)), 500)
    return () => window.clearInterval(tick)
  }, [state])

  const attempt = async (work: () => Promise<string>) => {
    setBusy(true)
    setNote(null)
    try {
      setNote({ good: true, words: await work() })
    } catch (failure) {
      setNote({ good: false, words: text(WORDS[codeOf(failure)] ?? { en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }) })
    }
    setBusy(false)
    void load()
  }
  const more = (count: number) => (count === 1 ? text({ en: "1 more vote is needed.", de: "Es fehlt noch 1 Stimme." }) : text({ en: `${count} more votes are needed.`, de: `Es fehlen noch ${count} Stimmen.` }))
  const request = (event: FormEvent) => {
    event.preventDefault()
    const wish = query.trim()
    if (!wish) return
    void attempt(async () => {
      const answer = await send<{ status: "added" | "vote"; title: string; missing?: number }>("request", { query: wish })
      setQuery("")
      return answer.status === "added" ? text({ en: `“${answer.title}” is in the queue.`, de: `„${answer.title}“ ist in der Warteschlange.` }) : text({ en: `“${answer.title}” is put to the vote. `, de: `Über „${answer.title}“ wird abgestimmt. ` }) + more(answer.missing ?? 1)
    })
  }
  const vote = (id?: string) =>
    void attempt(async () => {
      const { missing } = await send<{ missing: number }>("vote", id ? { id } : undefined)
      return missing ? text({ en: "Your vote counts. ", de: "Deine Stimme zählt. " }) + more(missing) : text({ en: "That was the last vote needed.", de: "Das war die letzte nötige Stimme." })
    })

  if (session === "loading" || (signedIn && !state && !closed)) {
    return (
      <PlainPage>
        <Waiting label={text({ en: "One moment …", de: "Einen Moment …" })} className="min-h-[50dvh]" />
      </PlainPage>
    )
  }
  if (!signedIn || closed === "unauthorized") {
    return (
      <PlainPage>
        <Notice title={text({ en: "What is playing on your server?", de: "Was läuft auf deinem Server?" })} action={<Link href={`/login?next=/s/${guildId}`} className="btn btn-lg btn-flow">{text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}</Link>}>
          {text({ en: "This page is only for people who are on this Discord server. So sign in first.", de: "Diese Seite ist nur für Leute, die auf diesem Discord-Server sind. Melde dich also zuerst an." })}
        </Notice>
      </PlainPage>
    )
  }
  if (closed === "members_off" || closed === "not_a_member") {
    return (
      <PlainPage>
        {closed === "members_off" ? (
          <Notice title={text({ en: "This page is off", de: "Diese Seite ist aus" })}>{text({ en: "Whoever runs the server can switch it on in the Control Panel, under Rights and DJs.", de: "Wer den Server betreibt, kann sie im Control Panel unter „Rechte und DJs“ einschalten." })}</Notice>
        ) : (
          <Notice title={text({ en: "You are not on this server", de: "Du bist nicht auf diesem Server" })} action={<Link href={`/login?next=/s/${guildId}`} className="btn btn-line">{text({ en: "Sign in again", de: "Neu anmelden" })}</Link>}>
            {text({ en: "Have you just joined it on Discord? Then sign in here once more, so that we see it.", de: "Bist du ihm auf Discord gerade erst beigetreten? Dann melde dich hier noch einmal an, damit wir es sehen." })}
          </Notice>
        )}
      </PlainPage>
    )
  }
  if (!state) {
    return (
      <PlainPage>
        <Notice title={text({ en: "The bot is not answering", de: "Der Bot antwortet nicht" })}>{text({ en: "We keep trying by ourselves.", de: "Wir versuchen es von selbst weiter." })}</Notice>
      </PlainPage>
    )
  }

  const song = state.nowPlaying
  return (
    <PlainPage>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <h1 className="text-3xl font-extrabold sm:text-4xl">{state.server || text({ en: "What is playing", de: "Was gerade läuft" })}</h1>
        <Link href={`/s/${guildId}/party`} className="flex min-h-11 items-center gap-2 font-medium text-foreground/80 hover:text-primary">
          <Tv aria-hidden size={18} /> {text({ en: "Party view", de: "Partyansicht" })}
        </Link>
      </div>
      {closed && <p role="alert" className="mt-3 text-amber-300">{text({ en: "The bot is not answering right now. This is the last we know.", de: "Der Bot antwortet gerade nicht. Das hier ist der letzte Stand." })}</p>}

      <section className="mt-7" aria-label={text({ en: "Now", de: "Jetzt" })}>
        {song ? (
          <>
            <div className="flex items-center gap-4 sm:gap-5">
              <Cover title={song.title} url={song.artworkUrl} className="size-20 sm:size-28" />
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-xl font-bold sm:text-2xl">{song.title}</p>
                <p className="truncate text-foreground/70">{song.author}</p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-3 text-sm tabular-nums text-foreground/65">
              <span>{clock(position)}</span>
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/15">
                <span className="block h-full rounded-full bg-primary" style={{ width: `${song.duration ? Math.min(100, (position / song.duration) * 100) : 0}%` }} />
              </span>
              <span>{clock(song.duration)}</span>
            </div>
            {state.mayVote && state.skip && (
              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                <button type="button" onClick={() => vote()} disabled={busy || state.skip.voted || !state.listening} className="btn btn-line disabled:opacity-55">
                  {state.skip.voted ? <Check size={18} /> : <SkipForward size={18} />} {state.skip.voted ? text({ en: "You voted for skipping", de: "Du hast fürs Überspringen gestimmt" }) : text({ en: "Skip this song", de: "Dieses Lied überspringen" })}
                </button>
                <span className="text-foreground/65">{state.listening ? more(Math.max(1, state.skip.missing)) : text(WORDS.join_channel)}</span>
              </div>
            )}
          </>
        ) : (
          <p className="text-xl text-foreground/75">{text({ en: "Nothing is playing right now.", de: "Gerade läuft nichts." })}</p>
        )}
      </section>

      {state.mayRequest && (
        <form onSubmit={request} className="mt-10">
          <label htmlFor="wish" className="text-xl font-bold">
            {text({ en: "Request a song", de: "Ein Lied wünschen" })}
          </label>
          <p id="wish-hint" className="mt-1 text-foreground/65">
            {!state.inVoice ? text(WORDS.join_voice) : state.requestByVote && state.playing ? text({ en: "The listeners vote on whether it is played.", de: "Die Zuhörer stimmen ab, ob er gespielt wird." }) : text({ en: "Title and artist, or a link.", de: "Titel und Künstler, oder ein Link." })}
          </p>
          <div className="mt-3 flex flex-wrap gap-2.5">
            <input id="wish" value={query} onChange={(event) => setQuery(event.target.value)} maxLength={500} aria-describedby="wish-hint" autoComplete="off" className="field min-w-0 flex-1 basis-56" />
            <button type="submit" disabled={busy || !state.inVoice || !query.trim()} className="btn btn-flow disabled:opacity-55">
              {text({ en: "Request", de: "Wünschen" })}
            </button>
          </div>
        </form>
      )}
      <div role="status">{note && <p className={note.good ? "mt-4 text-emerald-400" : "mt-4 text-amber-300"}>{note.words}</p>}</div>

      {state.votes.length > 0 && (
        <section className="mt-10">
          <h2 className="font-sans text-xl font-bold tracking-normal">{text({ en: "Open votes", de: "Offene Abstimmungen" })}</h2>
          <ul className="mt-3 border-t border-border">
            {state.votes.map((entry) => {
              const label = entry.label.replace(/[*`]/g, "")
              return (
                <li key={entry.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border/70 py-3">
                  <span className="min-w-0 flex-1 basis-48">
                    <span className="block font-semibold">{label}</span>
                    <span className="text-foreground/65">{more(Math.max(1, entry.missing))}</span>
                  </span>
                  {state.mayVote && (
                    <button type="button" onClick={() => vote(entry.id)} disabled={busy || entry.voted || !state.listening} aria-label={text({ en: `Vote for ${label}`, de: `Für ${label} stimmen` })} className="btn btn-sm btn-line disabled:opacity-55">
                      {entry.voted ? <Check size={16} /> : <ThumbsUp size={16} />} {entry.voted ? text({ en: "Voted", de: "Abgestimmt" }) : text({ en: "I'm for it", de: "Dafür" })}
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <section className="mt-10">
        <h2 className="font-sans text-xl font-bold tracking-normal">{text({ en: "Up next", de: "Als Nächstes" })}</h2>
        {state.queue.length === 0 ? (
          <p className="mt-2 text-foreground/65">{text({ en: "No songs yet.", de: "Noch keine Lieder." })}</p>
        ) : (
          <ol className="mt-3 border-t border-border">
            {state.queue.map((track, i) => (
              <li key={`${track.title}-${i}`} className="flex items-center gap-3.5 border-b border-border/70 py-2.5">
                <Cover title={track.title} url={track.artworkUrl} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{track.title}</span>
                  <span className="block truncate text-sm text-foreground/60">{track.author}</span>
                </span>
                <span className="text-sm tabular-nums text-foreground/60">{clock(track.duration)}</span>
              </li>
            ))}
          </ol>
        )}
        {state.queueLength > state.queue.length && <p className="mt-3 text-foreground/65">{text({ en: `And ${state.queueLength - state.queue.length} more.`, de: `Und ${state.queueLength - state.queue.length} weitere.` })}</p>}
      </section>
    </PlainPage>
  )
}
