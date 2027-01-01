"use client"

import Link from "next/link"
import { useParty, type PartySource } from "./use-party"
import { Notice, PlainPage } from "@/components/members/plain-page"
import { useSession } from "@/components/members/use-session"
import { Waiting } from "@/components/trouble/waiting"
import { useText } from "@/lib/ui-language"
import { Stage } from "./stage"

/** The whole screen for the evening: cover, lyrics, calm light, and a code for requests from the sofa. */
export function PartyView({ guildId, source }: { guildId: string; source: PartySource }) {
  const text = useText()
  const session = useSession()
  const signedIn = typeof session === "object" && session !== null
  const party = useParty(guildId, source, signedIn)
  const { song, problem, ready } = party
  const back = source === "panel" ? `/control-panel?guild=${guildId}&view=player` : `/s/${guildId}`
  const here = source === "panel" ? `/control-panel/party?guild=${guildId}` : `/s/${guildId}/party`

  if (session === "loading" || (signedIn && !ready && !problem)) return <Waiting label={text({ en: "The party is being set up", de: "Die Party wird aufgebaut" })} className="min-h-dvh" />
  if (!signedIn || problem === "unauthorized" || problem === "not_a_member" || problem === "members_off" || (problem && !ready && problem !== "bot_unreachable")) {
    const closed = problem === "members_off"
    return (
      <PlainPage>
        <Notice
          title={closed ? text({ en: "This page is off", de: "Diese Seite ist aus" }) : signedIn ? text({ en: "No way in", de: "Hier kommst du nicht rein" }) : text({ en: "Sign in first", de: "Erst anmelden" })}
          action={closed ? undefined : <Link href={`/login?next=${encodeURIComponent(here)}`} className="btn btn-lg btn-flow">{text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}</Link>}
        >
          {closed
            ? text({ en: "Whoever runs the server can switch it on in the Control Panel, under Rights and DJs.", de: "Wer den Server betreibt, kann sie im Control Panel unter „Rechte und DJs“ einschalten." })
            : text({ en: "The party view belongs to people who are on this Discord server.", de: "Die Partyansicht ist für Leute, die auf diesem Discord-Server sind." })}
        </Notice>
      </PlainPage>
    )
  }
  return <Stage guildId={guildId} back={back} party={party} song={song} />
}
