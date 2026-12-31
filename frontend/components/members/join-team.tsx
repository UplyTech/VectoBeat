"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Notice, PlainPage } from "./plain-page"
import { useSession } from "./use-session"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import { ApiError } from "@/lib/api-client"
import { useText } from "@/lib/ui-language"

const PROBLEMS: Record<string, { en: string; de: string }> = {
  invite_over: { en: "This link is no longer valid. Ask for a new one.", de: "Dieser Link gilt nicht mehr. Bitte lass dir einen neuen geben." },
  not_a_member: { en: "You are not on this Discord server, or have joined it since you signed in here. Then sign in again.", de: "Du bist nicht auf diesem Discord-Server, oder du bist ihm erst nach dem Anmelden beigetreten. Dann melde dich hier noch einmal an." },
  team_full: { en: "The team already has 25 people.", de: "Das Team hat schon 25 Leute." },
}
const keyOf = (guildId: string) => `team_invite_${guildId}`

export function JoinTeam({ guildId }: { guildId: string }) {
  const text = useText()
  const session = useSession()
  const ask = usePanelRequest()
  const [code, setCode] = useState<string | null>(null)
  const [state, setState] = useState<"ready" | "busy" | "done">("ready")
  const [problem, setProblem] = useState<string | null>(null)

  // The code stands behind "#", so it never reaches a server log. It is kept while Discord asks for the sign-in.
  useEffect(() => {
    const given = window.location.hash.slice(1)
    try {
      if (given) window.sessionStorage.setItem(keyOf(guildId), given)
      setCode(given || window.sessionStorage.getItem(keyOf(guildId)) || "")
    } catch {
      setCode(given)
    }
    if (given) window.history.replaceState(null, "", window.location.pathname + window.location.search)
  }, [guildId])

  const join = async () => {
    setState("busy")
    setProblem(null)
    try {
      await ask("/api/control-panel/team/invite", { method: "PUT", data: { guildId, code } })
      setState("done")
    } catch (failure) {
      const known = failure instanceof ApiError ? PROBLEMS[failure.message] : undefined
      setProblem(text(known ?? { en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }))
      setState("ready")
    }
  }

  if (session === "loading" || code === null) return <PlainPage><p role="status" className="text-foreground/70">{text({ en: "One moment …", de: "Einen Moment …" })}</p></PlainPage>
  if (!guildId || !code) return <PlainPage><Notice title={text({ en: "Something is missing from this link", de: "An diesem Link fehlt etwas" })}>{text({ en: "Please copy it once more in full.", de: "Bitte kopiere ihn noch einmal vollständig." })}</Notice></PlainPage>
  if (!session) {
    return (
      <PlainPage>
        <Notice title={text({ en: "You are invited to the team", de: "Du bist ins Team eingeladen" })} action={<Link href={`/login?next=${encodeURIComponent(`/control-panel/join?guild=${guildId}`)}`} className="btn btn-lg btn-flow">{text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}</Link>}>
          {text({ en: "Sign in first, so that we know who joins.", de: "Melde dich zuerst an, damit wir wissen, wer dazukommt." })}
        </Notice>
      </PlainPage>
    )
  }
  if (state === "done") {
    return (
      <PlainPage>
        <Notice title={text({ en: "You are in the team", de: "Du bist im Team" })} action={<Link href={`/control-panel?guild=${guildId}&view=player`} className="btn btn-lg btn-flow">{text({ en: "Open the player", de: "Player öffnen" })}</Link>}>
          {text({ en: "You can now use player, playlists and history of this server.", de: "Du kannst jetzt Player, Playlists und Verlauf dieses Servers benutzen." })}
        </Notice>
      </PlainPage>
    )
  }
  return (
    <PlainPage>
      <Notice
        title={text({ en: "You are invited to the team", de: "Du bist ins Team eingeladen" })}
        action={
          <button type="button" onClick={() => void join()} disabled={state === "busy"} className="btn btn-lg btn-flow disabled:opacity-60">
            {text({ en: "Join the team", de: "Ins Team kommen" })}
          </button>
        }
      >
        {text({ en: `You are signed in as ${session.name}. In the team you can use player, playlists and history. You see neither settings nor billing.`, de: `Du bist als ${session.name} angemeldet. Im Team kannst du Player, Playlists und Verlauf benutzen. Einstellungen und Rechnung siehst du nicht.` })}
      </Notice>
      {problem && <p role="alert" className="mt-5 text-amber-300">{problem}</p>}
    </PlainPage>
  )
}
