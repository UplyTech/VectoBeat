"use client"

import Link from "next/link"
import { Tv } from "lucide-react"
import { Notice, PlainPage } from "./plain-page"
import { useSession } from "./use-session"
import { Waiting } from "@/components/trouble/waiting"
import { Cover } from "@/components/panel/cover"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import { clock } from "@/components/panel/use-music"
import { useText } from "@/lib/ui-language"
import { useMember } from "./member-page/use-member"
import { MembersClosed } from "./member-page/members-closed"
import { CurrentSong } from "./member-page/current-song"
import { WORDS } from "./member-page/words"
import { MemberVotes } from "./member-page/member-votes"

/** /s/<server>: what is playing, the queue, one song request, votes. */
export function MemberPage({ guildId }: { guildId: string }) {
  const text = useText()
  const session = useSession()
  const ask = usePanelRequest()
  const { attempt, send, more, signedIn, state, closed, position, busy, request, query, setQuery, note } = useMember({ session, ask, guildId })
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
    return <MembersClosed closed={closed} guildId={guildId} />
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
        <CurrentSong song={song} position={position} state={state} vote={vote} busy={busy} more={more} />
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

      <MemberVotes state={state} more={more} vote={vote} busy={busy} />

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
