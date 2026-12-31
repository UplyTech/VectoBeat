"use client"

import { useEffect, useState, type FormEvent } from "react"
import Link from "next/link"
import type { Friend } from "@/lib/community/friends"
import { useAuth } from "@/lib/hooks/useAuth"
import { useText } from "@/lib/ui-language"
import { useCommunity } from "./use-community"

/** Friends are people who have both said yes. */
export function Friends() {
  const text = useText()
  const { isLoggedIn } = useAuth()
  const { ask, problem } = useCommunity()
  const [friends, setFriends] = useState<Friend[] | null>(null)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)

  useEffect(() => {
    if (isLoggedIn) ask<{ friends: Friend[] }>("/api/community/friends").then((answer) => setFriends(answer.friends), () => undefined)
  }, [ask, isLoggedIn])
  if (!isLoggedIn || !friends) return null

  const change = async (method: "POST" | "DELETE", handle: string, done?: string) => {
    setNote(null)
    try {
      setFriends((await ask<{ friends: Friend[] }>("/api/community/friends", { method, data: { handle } })).friends)
      if (done) setNote({ good: true, words: done })
    } catch (error) {
      setNote({ good: false, words: problem(error) })
    }
  }
  const add = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const handle = String(new FormData(event.currentTarget).get("handle") ?? "").trim()
    event.currentTarget.reset()
    if (handle) void change("POST", handle, text({ en: "Asked. Once they agree, you are friends.", de: "Angefragt. Sagt die Person ja, seid ihr Freunde." }))
  }

  return (
    <section className="wrap pb-24">
      <div className="panel grid gap-x-14 gap-y-8 p-6 sm:p-10 lg:grid-cols-2">
        <div>
          <h2 className="text-3xl font-extrabold">{text({ en: "Friends", de: "Freunde" })}</h2>
          <p className="mt-3 text-lg text-foreground/75">{text({ en: "Enter the name from their profile address. They have to agree.", de: "Gib den Namen aus der Profiladresse ein. Die Person muss zustimmen." })}</p>
          <form onSubmit={add} className="mt-5 flex flex-wrap gap-3">
            <input name="handle" required maxLength={64} autoComplete="off" aria-label={text({ en: "Name from the profile", de: "Name aus dem Profil" })} placeholder="@name" className="field min-w-0 flex-1 basis-44" />
            <button type="submit" className="btn btn-flow">{text({ en: "Ask", de: "Anfragen" })}</button>
          </form>
          {note && <p role="status" className={note.good ? "mt-3 text-foreground/80" : "mt-3 text-amber-300"}>{note.words}</p>}
        </div>
        {friends.length === 0 ? <p className="self-center text-lg text-foreground/70">{text({ en: "Nobody here yet.", de: "Hier ist noch niemand." })}</p> : (
          <ul>
            {friends.map((friend) => (
              <li key={friend.handle} className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border py-3">
                <span className="min-w-0 flex-1 truncate text-lg font-semibold">{friend.open ? <Link href={`/profile/${encodeURIComponent(friend.handle)}`} className="hover:text-primary">{friend.name}</Link> : friend.name}</span>
                {friend.state === "asks" && <button type="button" onClick={() => void change("POST", friend.handle)} className="btn btn-sm btn-flow">{text({ en: "Say yes", de: "Zusagen" })}</button>}
                <button type="button" onClick={() => void change("DELETE", friend.handle)} className="btn btn-sm btn-quiet">{friend.state === "friend" ? text({ en: "Remove", de: "Entfernen" }) : friend.state === "asked" ? text({ en: "Take back", de: "Zurücknehmen" }) : text({ en: "No", de: "Nein" })}</button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
