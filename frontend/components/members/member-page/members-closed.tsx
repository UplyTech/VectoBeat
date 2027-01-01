"use client"

/** The page is switched off or for members only. */
import Link from "next/link"
import { Notice, PlainPage } from "../plain-page"
import { useText } from "@/lib/ui-language"

export const MembersClosed = ({ closed, guildId }: { closed: "members_off" | "not_a_member"; guildId: string }) => {
  const text = useText()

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
