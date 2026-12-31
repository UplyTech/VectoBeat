"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Check, Copy } from "lucide-react"
import { SmartLink } from "@/components/site/smart-link"
import { Turntable } from "@/components/site/turntable"
import { LINKS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { playCommand, type MoodId } from "@/lib/welcome"

export type Saved = { playlist: { name: string; status: "saved" | "kept" | "failed"; count: number } | null }

export function Finish({ guildId, serverName, mood, saved }: { guildId: string; serverName: string; mood?: MoodId; saved: Saved }) {
  const text = useText()
  const heading = useRef<HTMLHeadingElement>(null)
  const command = useRef<HTMLElement>(null)
  const [copied, setCopied] = useState(false)
  const { playlist } = saved
  useEffect(() => heading.current?.focus(), [])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(playCommand(mood))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1600)
    } catch {
      // Without access to the clipboard the text is at least selected.
      if (command.current) window.getSelection()?.selectAllChildren(command.current)
    }
  }

  return (
    <section className="my-auto grid items-center gap-10 py-8 lg:grid-cols-[1.15fr_1fr]">
      <div className="min-w-0">
        <h1 ref={heading} tabIndex={-1} className="text-5xl font-extrabold outline-none sm:text-7xl">
          {text({ en: "Now type /play", de: "Jetzt /play tippen" })}
        </h1>
        <p className="mt-5 max-w-[52ch] text-lg text-foreground/75">
          {text({ en: `${serverName} is ready. Join a voice channel, then type or paste this into a text channel.`, de: `${serverName} ist startklar. Geh in einen Sprachkanal und tippe das hier in einen Textkanal, oder füg es ein.` })}
        </p>
        <div className="panel mt-7 flex items-center justify-between gap-3 p-3 pl-5 max-sm:flex-col max-sm:items-stretch max-sm:pl-3">
          <code ref={command} className="min-w-0 font-mono text-xl [overflow-wrap:anywhere] max-sm:px-2 max-sm:py-3">
            {playCommand(mood)}
          </code>
          <button type="button" onClick={() => void copy()} className="btn btn-lg btn-flow shrink-0">
            {copied ? <Check size={20} aria-hidden /> : <Copy size={20} aria-hidden />}
            <span aria-live="polite">{copied ? text({ en: "Copied", de: "Kopiert" }) : text({ en: "Copy", de: "Kopieren" })}</span>
          </button>
        </div>
        {playlist && (
          <p className="mt-5 max-w-[56ch] text-foreground/75">
            {playlist.status === "saved" && text({ en: `The playlist “${playlist.name}” is ready with ${playlist.count} songs. You start it in the Control Panel under Playlists.`, de: `Die Playlist „${playlist.name}“ ist fertig, mit ${playlist.count} Liedern. Du startest sie im Control Panel unter Playlists.` })}
            {playlist.status === "kept" && text({ en: `You already have a playlist called “${playlist.name}”. We left it as it is.`, de: `Eine Playlist „${playlist.name}“ habt ihr schon. Wir haben sie so gelassen.` })}
            {playlist.status === "failed" && text({ en: "We could not make the playlist, because the search found nothing just now. Everything else is saved.", de: "Die Playlist hat nicht geklappt, die Suche hat gerade nichts gefunden. Alles andere ist gespeichert." })}
          </p>
        )}
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href={`/control-panel?guild=${guildId}&view=start`} className="btn btn-lg btn-line">
            {text({ en: "Open the Control Panel", de: "Zum Control Panel" })}
          </Link>
          <SmartLink link={LINKS.discord} className="btn btn-lg btn-line">
            {text({ en: "Our Discord server", de: "Unser Discord-Server" })}
          </SmartLink>
        </div>
      </div>
      <Turntable className="mx-auto w-full max-w-md max-lg:hidden" />
    </section>
  )
}
