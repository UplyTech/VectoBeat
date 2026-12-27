"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { Playlist } from "@/lib/community/events"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { ReportButton } from "./report-button"
import { SleeveFront } from "./shelf"
import { useCommunity } from "./use-community"

export function PlaylistVotes({ playlists, signedIn }: { playlists: Playlist[]; signedIn: boolean }) {
  const text = useText()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const vote = async (playlistId: string) => {
    setBusy(true)
    setFailed(null)
    try {
      await ask("/api/community/events", { method: "POST", data: { step: "vote", playlistId } })
      router.refresh()
    } catch (error) {
      setFailed(problem(error))
    }
    setBusy(false)
  }
  return (
    <>
      <ol className="mt-8">
        {playlists.map((playlist) => (
          <li key={playlist.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 border-t border-white/20 py-5">
            <SleeveFront song={{ title: playlist.title, artist: playlist.author ?? "" }} className="size-16 shrink-0" />
            <span className="min-w-0 flex-1 basis-40">
              <a href={playlist.url} target="_blank" rel="noreferrer nofollow" className="break-words text-xl font-semibold hover:text-primary">{playlist.title}</a>
              <span className="flex flex-wrap items-center gap-x-5 text-[#e4d8ff]">
                {playlist.author && text({ en: `from ${playlist.author}`, de: `von ${playlist.author}` })}
                {signedIn && !playlist.mine && <ReportButton kind="playlist" id={playlist.id} />}
              </span>
            </span>
            <span className="flex items-center gap-4">
              <span className="font-display text-2xl font-extrabold tabular-nums">{playlist.votes}</span>
              {playlist.mine ? <span className="text-[#e4d8ff]">{text({ en: "yours", de: "deine" })}</span> : signedIn ? (
                <button type="button" disabled={busy} aria-pressed={playlist.voted} onClick={() => void vote(playlist.id)} className={cn("btn disabled:opacity-60", playlist.voted ? "bg-primary text-primary-foreground" : "btn-line")}>{playlist.voted ? text({ en: "Your vote", de: "Deine Stimme" }) : text({ en: "Vote", de: "Abstimmen" })}</button>
              ) : <Link href="/login?next=/events" className="btn btn-line">{text({ en: "Vote", de: "Abstimmen" })}</Link>}
            </span>
          </li>
        ))}
      </ol>
      {failed && <p role="alert" className="mt-3 text-amber-300">{failed}</p>}
    </>
  )
}

export function PlaylistForm() {
  const text = useText()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)
  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    setNote(null)
    try {
      const { waiting } = await ask<{ waiting: boolean }>("/api/community/events", { method: "POST", data: Object.fromEntries(new FormData(form)) })
      form.reset()
      setNote({ good: true, words: waiting ? text({ en: "Thank you. We take a short look at it first.", de: "Danke. Wir sehen kurz drüber." }) : text({ en: "It is in. Now you need votes.", de: "Sie ist drin. Jetzt brauchst du Stimmen." }) })
      router.refresh()
    } catch (error) {
      setNote({ good: false, words: problem(error) })
    }
    setBusy(false)
  }
  return (
    <form onSubmit={(event) => void send(event)} className="grid gap-4">
      <h3 className="font-display text-2xl font-extrabold">{text({ en: "Suggest yours", de: "Deine vorschlagen" })}</h3>
      <label className="grid gap-1.5 font-medium">{text({ en: "Name of the playlist", de: "Name der Playlist" })}<input name="title" required minLength={3} maxLength={100} className="field" /></label>
      <label className="grid gap-1.5 font-medium">{text({ en: "Link", de: "Link" })}<input name="url" type="url" required maxLength={300} placeholder="https://open.spotify.com/playlist/…" className="field" /></label>
      <button type="submit" disabled={busy} className="btn btn-flow justify-self-start disabled:opacity-60">{text({ en: "Suggest it", de: "Vorschlagen" })}</button>
      {note && <p role="status" className={note.good ? "" : "text-amber-300"}>{note.words}</p>}
    </form>
  )
}
