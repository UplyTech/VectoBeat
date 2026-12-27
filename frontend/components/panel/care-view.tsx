"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { Block, Empty, PlanLock, ViewHeader } from "./ui"
import { usePanelRequest } from "./use-panel-request"
import type { MembershipTier } from "@/lib/memberships"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import { useLocale, useText } from "@/lib/ui-language"

type Contact = { managerName: string | null; managerEmail: string | null; managerDiscord: string | null; escalationChannel: string | null; escalationNotes: string | null }
type Request = { id: string; status: string; summary: string; assignedTo: string | null; submittedAt: string; scheduledFor: string | null; resolvedAt: string | null; timeline?: Array<{ id: string; note: string | null; createdAt: string }> }
const STATUS: Record<string, { en: string; de: string }> = {
  acknowledged: { en: "We are on it", de: "Wir kümmern uns" },
  scheduled: { en: "Appointment made", de: "Termin steht" },
  resolved: { en: "Done", de: "Erledigt" },
}

/** Personal help in the Enterprise plan: who to talk to, one form, and what became of earlier requests. */
export function CareView({ guildId, server, email, tier }: { guildId: string; server: string; email?: string | null; tier: MembershipTier }) {
  const text = useText()
  const locale = useLocale()
  const ask = usePanelRequest()
  const open = getPlanCapabilities(tier).features.successPod
  const [contact, setContact] = useState<Contact | null>(null)
  const [requests, setRequests] = useState<Request[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [address, setAddress] = useState(email ?? "")
  const [wish, setWish] = useState("")
  const [sent, setSent] = useState<"busy" | "done" | "failed" | null>(null)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      const [person, list] = await Promise.all([ask<{ contact?: Contact }>("/api/scale/contact", { data: { guildId } }), ask<{ requests?: Request[] }>("/api/success-pod", { data: { guildId } })])
      setContact(person.contact ?? null)
      setRequests(list.requests ?? [])
    } catch {
      setFailed(true)
    }
  }, [ask, guildId])
  useEffect(() => {
    if (open) void load()
  }, [open, load])

  const send = async (event: FormEvent) => {
    event.preventDefault()
    setSent("busy")
    try {
      await ask("/api/success-pod", { method: "POST", data: { guildId, guildName: server, contact: address, summary: wish.trim() } })
      setWish("")
      setSent("done")
      void load()
    } catch {
      setSent("failed")
    }
  }
  const when = (value: string) => new Date(value).toLocaleString(locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })

  return (
    <>
      <ViewHeader title={text({ en: "Personal help", de: "Persönliche Hilfe" })} intro={text({ en: "Somebody who knows your setup.", de: "Jemand, der dein Setup kennt." })} />
      {!open ? (
        <PlanLock plan="enterprise">{text({ en: "A person who knows your setup, help with moving over and before big events.", de: "Jemand, der dein Setup kennt, und Hilfe beim Umzug und vor großen Events." })}</PlanLock>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
          <div className="space-y-5">
            <Block title={text({ en: "What do you need?", de: "Was brauchst du?" })} note={text({ en: "We reply within 2 business days.", de: "Wir antworten innerhalb von 2 Werktagen." })}>
              <form onSubmit={(event) => void send(event)} className="grid gap-4">
                <label className="grid gap-1.5 font-medium">
                  {text({ en: "Your request", de: "Dein Anliegen" })}
                  <textarea value={wish} onChange={(event) => setWish(event.target.value)} required rows={5} className="field" />
                </label>
                <label className="grid gap-1.5 font-medium">
                  {text({ en: "Email for the answer", de: "E-Mail für die Antwort" })}
                  <input type="email" value={address} onChange={(event) => setAddress(event.target.value)} required className="field" />
                </label>
                <div className="flex flex-wrap items-center gap-4">
                  <button type="submit" disabled={sent === "busy" || !wish.trim()} className="btn btn-flow disabled:opacity-55">{text({ en: "Send", de: "Abschicken" })}</button>
                  <p role="status" className={sent === "failed" ? "text-amber-300" : "text-emerald-400"}>
                    {sent === "done" && text({ en: "We have your request.", de: "Deine Anfrage ist da." })}
                    {sent === "failed" && text({ en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." })}
                  </p>
                </div>
              </form>
            </Block>
            <Block title={text({ en: "Your requests", de: "Deine Anfragen" })}>
              {failed && <p role="alert" className="text-amber-300">{text({ en: "Your requests could not be loaded.", de: "Deine Anfragen ließen sich nicht laden." })}</p>}
              {requests?.length === 0 && <Empty title={text({ en: "No requests yet", de: "Noch keine Anfragen" })} />}
              <ul>
                {requests?.map((entry) => {
                  const note = entry.timeline?.filter((step) => step.note).at(-1)
                  return (
                    <li key={entry.id} className="border-b border-border/70 py-4 last:border-0">
                      <p className="flex flex-wrap justify-between gap-x-6">
                        <span className="font-semibold">{text(STATUS[entry.status] ?? { en: "Received", de: "Eingegangen" })}</span>
                        <time dateTime={entry.submittedAt} className="text-foreground/60">{when(entry.submittedAt)}</time>
                      </p>
                      <p className="mt-1 line-clamp-4 whitespace-pre-wrap text-foreground/75">{entry.summary}</p>
                      {entry.scheduledFor && !entry.resolvedAt && <p className="mt-1">{text({ en: "Appointment: ", de: "Termin: " })}{when(entry.scheduledFor)}</p>}
                      {note && <p className="mt-1 text-foreground/75">{text({ en: "Our note: ", de: "Unsere Notiz: " })}{note.note}</p>}
                    </li>
                  )
                })}
              </ul>
            </Block>
          </div>
          <Block title={text({ en: "Your contact", de: "Deine Ansprechperson" })}>
            {contact?.managerName || contact?.managerEmail || contact?.managerDiscord ? (
              <div className="grid gap-1">
                {contact.managerName && <p className="text-xl font-bold">{contact.managerName}</p>}
                {contact.managerEmail && <a href={`mailto:${encodeURIComponent(contact.managerEmail)}`} className="break-all text-primary underline underline-offset-4">{contact.managerEmail}</a>}
                {contact.managerDiscord && <p>{text({ en: "On Discord: ", de: "Auf Discord: " })}{contact.managerDiscord}</p>}
                {contact.escalationChannel && <p className="mt-3">{text({ en: "When it is urgent: ", de: "Wenn es eilt: " })}{contact.escalationChannel}</p>}
                {contact.escalationNotes && <p className="mt-1 whitespace-pre-wrap text-foreground/75">{contact.escalationNotes}</p>}
              </div>
            ) : (
              <p className="text-foreground/70">{text({ en: "Nobody is entered yet. Just use the form.", de: "Noch ist niemand eingetragen. Nimm einfach das Formular." })}</p>
            )}
          </Block>
        </div>
      )}
    </>
  )
}
