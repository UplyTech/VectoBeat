"use client"

import { useCallback, useEffect, useState } from "react"
import { useCommunity } from "@/components/community/use-community"
import type { MyTicket } from "@/lib/support/customer"
import { useText } from "@/lib/ui-language"
import { AccessBlock } from "./support-access"
import { ViewHeader } from "./ui"
import { LOOK_EVERY, Conversation } from "./help/conversation"
import { Ask, Earlier } from "./help/ask"

/** Help inside the panel: a few questions first, then a person. What is written here is the same ticket as anywhere else. */
export function HelpView({ guildId, server, owner }: { guildId: string; server: string; owner: boolean }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [tickets, setTickets] = useState<MyTicket[] | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [open, setOpen] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const { tickets: list } = await ask<{ tickets: MyTicket[] }>("/api/support/mine")
      setTickets(list)
      setFailed(null)
      return list
    } catch (error) {
      setFailed(problem(error))
      return null
    }
  }, [ask, problem])
  // A conversation that is still open is what people came back for.
  useEffect(() => void load().then((list) => setOpen(list?.find((ticket) => ticket.open)?.id ?? null)), [load])
  useEffect(() => {
    const timer = window.setInterval(() => document.visibilityState === "visible" && open && void load(), LOOK_EVERY)
    return () => window.clearInterval(timer)
  }, [load, open])

  const shown = tickets?.find((ticket) => ticket.id === open)
  const others = tickets?.filter((ticket) => ticket.id !== open) ?? []
  return (
    <>
      <ViewHeader title={text({ en: "Help", de: "Hilfe" })} intro={text({ en: "Mostly there is an answer already. If not, you write to us, and a person reads it.", de: "Meistens gibt es schon eine Antwort. Wenn nicht, schreibst du uns, und ein Mensch liest es." })} />
      {owner && <AccessBlock guildId={guildId} />}
      {failed && <p role="alert" className="mb-5 text-amber-300">{failed}</p>}
      <div className="max-w-3xl">
        {shown ? (
          <Conversation key={shown.id} ticket={shown} onSent={load} onNew={() => setOpen(null)} />
        ) : (
          <Ask guildId={guildId} server={server} owner={owner} onSent={async (id) => { await load(); setOpen(id) }} />
        )}
        {others.length > 0 && (
          <section className="mt-14">
            <h2 className="mb-3 font-sans text-xl font-semibold tracking-normal">{text({ en: "Earlier questions", de: "Frühere Fragen" })}</h2>
            <ul>{others.map((ticket) => <Earlier key={ticket.id} ticket={ticket} onOpen={() => setOpen(ticket.id)} />)}</ul>
          </section>
        )}
      </div>
    </>
  )
}
