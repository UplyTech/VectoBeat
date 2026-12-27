"use client"

import { useEffect, useState } from "react"
import type { Friend } from "@/lib/community/friends"
import { useText } from "@/lib/ui-language"
import { useCommunity } from "./use-community"

/** On the profile of somebody else: ask, agree or end it. */
export function FriendButton({ handle }: { handle: string }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [friends, setFriends] = useState<Friend[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  useEffect(() => {
    ask<{ friends: Friend[] }>("/api/community/friends").then((answer) => setFriends(answer.friends), () => undefined)
  }, [ask])

  const change = async (method: "POST" | "DELETE") => {
    setBusy(true)
    setFailed(null)
    try {
      setFriends((await ask<{ friends: Friend[] }>("/api/community/friends", { method, data: { handle } })).friends)
    } catch (error) {
      setFailed(problem(error))
    }
    setBusy(false)
  }
  if (!friends) return null
  const state = friends.find((friend) => friend.handle === handle)?.state
  return (
    <div className="self-start sm:self-end">
      {state === "friend" || state === "asked" ? (
        <button type="button" disabled={busy} onClick={() => void change("DELETE")} className="btn btn-line disabled:opacity-60">{state === "friend" ? text({ en: "No longer friends", de: "Nicht mehr befreundet sein" }) : text({ en: "Take the request back", de: "Anfrage zurücknehmen" })}</button>
      ) : (
        <button type="button" disabled={busy} onClick={() => void change("POST")} className="btn btn-flow disabled:opacity-60">{state === "asks" ? text({ en: "Yes, be friends", de: "Ja, Freunde sein" }) : text({ en: "Be friends", de: "Freunde werden" })}</button>
      )}
      {failed && <p role="alert" className="mt-2 text-amber-300">{failed}</p>}
    </div>
  )
}
