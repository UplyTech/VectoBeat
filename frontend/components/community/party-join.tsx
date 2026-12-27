"use client"

import { useState } from "react"
import Link from "next/link"
import { useText } from "@/lib/ui-language"
import { useCommunity } from "./use-community"

export function PartyJoin({ eventId, guilds, joined, servers, signedIn }: { eventId: string; guilds: Array<{ id: string; name: string }>; joined: string[]; servers: number; signedIn: boolean }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [mine, setMine] = useState(joined)
  const [failed, setFailed] = useState<string | null>(null)
  const count = servers - joined.length + mine.length

  const change = async (guildId: string, on: boolean) => {
    const before = mine
    setMine(on ? [...mine, guildId] : mine.filter((id) => id !== guildId))
    setFailed(null)
    try {
      await ask("/api/community/servers", { method: "POST", data: { step: "party", guildId, eventId, on } })
    } catch (error) {
      setMine(before)
      setFailed(problem(error))
    }
  }
  return (
    <div className="mt-4 text-lg">
      {count > 0 && <p>{count === 1 ? text({ en: "1 server is in.", de: "1 Server ist dabei." }) : text({ en: `${count} servers are in.`, de: `${count} Server sind dabei.` })}</p>}
      {!signedIn ? (
        <Link href="/login?next=/events" className="btn btn-line mt-3">{text({ en: "Sign in and take part", de: "Anmelden und mitmachen" })}</Link>
      ) : guilds.length === 0 ? (
        <p className="mt-2 text-foreground/70">{text({ en: "Whoever runs your server can sign it up here.", de: "Wer deinen Server leitet, kann ihn hier anmelden." })}</p>
      ) : (
        <fieldset className="mt-3">
          <legend className="font-semibold">{text({ en: "Who takes part?", de: "Wer macht mit?" })}</legend>
          <div className="mt-2 flex flex-wrap gap-x-7 gap-y-1">
            {guilds.map((guild) => <label key={guild.id} className="flex min-h-10 items-center gap-2.5"><input type="checkbox" checked={mine.includes(guild.id)} onChange={(event) => void change(guild.id, event.target.checked)} className="size-5 accent-primary" /> {guild.name}</label>)}
          </div>
        </fieldset>
      )}
      {failed && <p role="alert" className="mt-2 text-amber-300">{failed}</p>}
    </div>
  )
}
