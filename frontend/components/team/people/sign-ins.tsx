"use client"

/** Sign-ins of a person. */
import { useState } from "react"
import { useText } from "@/lib/ui-language"
import { Ago, Line, State, useTeamData } from "../parts"

type SignIn = { id?: string; createdAt: string; ipAddress?: string | null; location?: string | null; userAgent?: string | null }

/** Shown only on request, because every look is written into the log of the account. */
export function SignIns({ id }: { id: string }) {
  const text = useText()
  const [open, setOpen] = useState(false)
  return open ? <SignInList id={id} /> : (
    <div className="mt-5">
      <button type="button" onClick={() => setOpen(true)} className="btn btn-sm btn-line">{text({ en: "Show the last sign-ins", de: "Letzte Anmeldungen zeigen" })}</button>
      <p className="mt-2 text-foreground/60">{text({ en: "Only for a ticket that needs it. That you have looked is written into the log.", de: "Nur für ein Ticket, das es braucht. Dass du nachgesehen hast, steht danach im Protokoll." })}</p>
    </div>
  )
}

function SignInList({ id }: { id: string }) {
  const text = useText()
  const { data, failed, reload } = useTeamData<{ events: SignIn[] }>("/api/admin/users/login-events", { targetId: id })
  return (
    <div className="mt-5">
      <State data={data} failed={failed} onRetry={reload}>
        {data?.events.length === 0 && <p className="text-foreground/65">{text({ en: "None in the last 90 days.", de: "In den letzten 90 Tagen keine." })}</p>}
        <ul>{data?.events.map((event, index) => <Line key={event.id ?? index} title={<Ago at={event.createdAt} />}>{[event.location, event.ipAddress, event.userAgent].filter(Boolean).join(", ") || text({ en: "no details", de: "keine Angaben" })}</Line>)}</ul>
      </State>
    </div>
  )
}
