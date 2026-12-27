"use client"

import { useState } from "react"
import Link from "next/link"
import { Empty } from "@/components/panel/ui"
import type { PeopleFound, Person } from "@/lib/team/people"
import { isTeamRole, ROLE_NAMES, TEAM_ROLES } from "@/lib/team/roles"
import type { Words } from "@/lib/i18n/translate"
import { MEMBERSHIP_TIERS, normalizeTierId } from "@/lib/memberships"
import { useLocale, useText } from "@/lib/ui-language"
import { Ago, AreaHeader, BackLink, Heading, Line, SearchField, State, SureButton, useTeamAction, useTeamData } from "./parts"

const OTHER_ROLES: Record<string, Words> = { member: { en: "Customer", de: "Kunde" }, partner: { en: "Partner", de: "Partner" }, supporter: { en: "Supporter", de: "Unterstützer" } }
const roleName = (role: string): Words => (isTeamRole(role) ? ROLE_NAMES[role] : (OTHER_ROLES[role] ?? { en: role, de: role }))

export function PeopleSearch() {
  const text = useText()
  const [q, setQ] = useState("")
  const { data, failed, busy, reload } = useTeamData<PeopleFound>("/api/team/people", { q })
  return (
    <>
      <AreaHeader area="people" />
      <div className="max-w-xl"><SearchField label={text({ en: "Name, server, ID or mail address", de: "Name, Server, ID oder Mail-Adresse" })} value={q} onChange={setQ} /></div>
      <State data={data} failed={failed} onRetry={reload}>
        <div aria-busy={busy} className="mt-8">
          {data && data.people.length + data.servers.length === 0 && <Empty title={text({ en: "Nothing found", de: "Nichts gefunden" })} mood="search">{text({ en: "Servers without a paid plan can only be found through the account of the person who runs them.", de: "Server ohne bezahlten Plan findest du nur über das Konto der Person, die sie betreibt." })}</Empty>}
          {Boolean(data?.servers.length) && (
            <>
              <Heading>{text({ en: "Servers", de: "Server" })}</Heading>
              <ul>
                {data?.servers.map((server, index) => (
                  <Line key={`${server.id}${index}`} title={server.name} side={<Link href={`/control-panel/admin/people/${server.owner}`} className="btn btn-sm btn-line">{text({ en: "Who pays", de: "Wer bezahlt" })}</Link>}>
                    {MEMBERSHIP_TIERS[normalizeTierId(server.tier)].name}, {server.id}
                  </Line>
                ))}
              </ul>
            </>
          )}
          {Boolean(data?.people.length) && (
            <>
              <Heading>{q ? text({ en: "People", de: "Nutzer" }) : text({ en: "Here last", de: "Zuletzt hier" })}</Heading>
              <ul>
                {data?.people.map((person) => (
                  <li key={person.id} className="border-t border-border/70">
                    <Link href={`/control-panel/admin/people/${person.id}`} className="group flex items-center gap-4 py-3">
                      <Avatar name={person.name} url={person.avatarUrl} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-semibold group-hover:text-primary">{person.name}</span>
                        <span className="block truncate text-foreground/65">{person.role !== "member" && `${text(roleName(person.role))}, `}{person.servers === 1 ? text({ en: "1 server", de: "1 Server" }) : text({ en: `${person.servers} servers`, de: `${person.servers} Server` })}</span>
                      </span>
                      {person.lastSeen && <Ago at={person.lastSeen} className="text-foreground/60" />}
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </State>
    </>
  )
}

const Avatar = ({ name, url, large }: { name: string; url: string | null; large?: boolean }) => (
  <span aria-hidden className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary font-bold text-white ${large ? "size-16 text-2xl" : "size-10"}`}>
    {/* eslint-disable-next-line @next/next/no-img-element -- Discord avatar */}
    {url ? <img src={url} alt="" className="size-full object-cover" /> : (name[0] ?? "?").toUpperCase()}
  </span>
)

export function PersonPage({ id, me, mayRoles, mayBans }: { id: string; me: string; mayRoles: boolean; mayBans: boolean }) {
  const text = useText()
  const { data, failed, reload } = useTeamData<Person>(`/api/team/people/${id}`)
  return (
    <>
      <BackLink href="/control-panel/admin/people">{text({ en: "Search again", de: "Neu suchen" })}</BackLink>
      <State data={data} failed={failed} onRetry={reload}>{data && <Details person={data} me={me} mayRoles={mayRoles} mayBans={mayBans} reload={reload} />}</State>
    </>
  )
}

type SignIn = { id?: string; createdAt: string; ipAddress?: string | null; location?: string | null; userAgent?: string | null }

function Details({ person, me, mayRoles, mayBans, reload }: { person: Person; me: string; mayRoles: boolean; mayBans: boolean; reload: () => Promise<void> }) {
  const text = useText()
  const locale = useLocale()
  const { run, busy } = useTeamAction()
  const giveRole = async (role: string) => {
    if (await run("/api/admin/users", "PATCH", { targetId: person.id, role }, text({ en: "The role is changed", de: "Die Rolle ist geändert" }))) await reload()
  }
  const unlock = async () => {
    if (await run("/api/admin/users/two-factor-unlock", "POST", { targetId: person.id }, text({ en: "Unlocked. The person gets a mail about it.", de: "Entsperrt. Die Person bekommt eine Mail dazu." }))) await reload()
  }
  // The owner picks from all roles; support can only move somebody between the roles outside the team.
  const roles = mayRoles ? [...Object.keys(OTHER_ROLES), ...TEAM_ROLES] : Object.keys(OTHER_ROLES)
  const fixed = person.id === me || (!mayRoles && isTeamRole(person.role))
  return (
    <div className="max-w-3xl">
      <header className="flex items-center gap-5">
        <Avatar name={person.name} url={person.avatarUrl} large />
        <div className="min-w-0">
          <h1 className="break-words text-3xl font-extrabold">{person.name}</h1>
          <p className="mt-1 break-words text-foreground/65">{[person.username, person.email].filter(Boolean).join(", ")}</p>
          <p className="text-foreground/50">{person.id}</p>
        </div>
      </header>
      <p className="mt-6 text-foreground/75">
        {person.lastSeen && <>{text({ en: "Last here ", de: "Zuletzt hier " })}<Ago at={person.lastSeen} />. </>}
        {person.devices === 1 ? text({ en: "Signed in on 1 device.", de: "Auf 1 Gerät angemeldet." }) : text({ en: `Signed in on ${person.devices} devices.`, de: `Auf ${person.devices} Geräten angemeldet.` })}{" "}
        {person.servers === 1 ? text({ en: "On 1 Discord server.", de: "Auf 1 Discord-Server." }) : text({ en: `On ${person.servers} Discord servers.`, de: `Auf ${person.servers} Discord-Servern.` })}
      </p>
      <p className="mt-2 flex flex-wrap gap-x-5 gap-y-1">
        {person.email && person.tickets > 0 && <Link href={`/control-panel/admin/tickets?q=${encodeURIComponent(person.email)}`} className="text-primary underline underline-offset-4">{person.tickets === 1 ? text({ en: "1 ticket", de: "1 Ticket" }) : text({ en: `${person.tickets} tickets`, de: `${person.tickets} Tickets` })}</Link>}
        {person.handle && <Link href={`/profile/${encodeURIComponent(person.handle)}`} className="text-primary underline underline-offset-4">{text({ en: "Public page", de: "Öffentliche Seite" })}</Link>}
      </p>

      <Heading>{text({ en: "Role", de: "Rolle" })}</Heading>
      {fixed ? (
        <p>{text(roleName(person.role))}{person.id === me && <span className="text-foreground/60">, {text({ en: "your own account", de: "dein eigenes Konto" })}</span>}</p>
      ) : (
        <select aria-label={text({ en: "Role", de: "Rolle" })} value={person.role} disabled={busy} onChange={(event) => void giveRole(event.target.value)} className="field max-w-xs">
          {roles.map((role) => <option key={role} value={role}>{text(roleName(role))}</option>)}
        </select>
      )}

      <Heading>{text({ en: "Plans", de: "Pläne" })}</Heading>
      {person.plans.length === 0 && <p className="text-foreground/65">{text({ en: "No paid plan.", de: "Kein bezahlter Plan." })}</p>}
      <ul>{person.plans.map((plan) => <Line key={plan.id} title={plan.server}>{MEMBERSHIP_TIERS[normalizeTierId(plan.tier)].name}{plan.status === "active" ? `, ${text({ en: "until", de: "bis" })} ${new Date(plan.until).toLocaleDateString(locale)}` : `, ${plan.status}`}, {plan.guildId}</Line>)}</ul>

      <Heading>{text({ en: "Signing in", de: "Anmelden" })}</Heading>
      <p>{person.twoFactor.on ? text({ en: "A code from the phone is needed (2FA).", de: "Es braucht einen Code vom Handy (2FA)." }) : text({ en: "Only with Discord, without a second code.", de: "Nur mit Discord, ohne zweiten Code." })}</p>
      {person.twoFactor.locked && <p className="mt-1 text-amber-300">{text({ en: "Locked after too many wrong codes.", de: "Gesperrt nach zu vielen falschen Codes." })}</p>}
      {person.twoFactor.on && (
        <div className="mt-3">
          <SureButton disabled={busy} question={text({ en: "Are you sure that you are talking to the owner of the account?", de: "Bist du sicher, dass du mit dem Besitzer des Kontos sprichst?" })} yes={text({ en: "Yes, unlock", de: "Ja, entsperren" })} onYes={unlock}>{text({ en: "Lift the lock", de: "Sperre aufheben" })}</SureButton>
        </div>
      )}
      <SignIns id={person.id} />

      {mayBans && person.bans.length > 0 && (
        <>
          <Heading>{text({ en: "Bans and warnings", de: "Sperren und Verwarnungen" })}</Heading>
          <ul>{person.bans.map((ban) => <Line key={ban.id} title={ban.type === "ban" ? text({ en: "Banned", de: "Gesperrt" }) : ban.type === "warn" ? text({ en: "Warned", de: "Verwarnt" }) : ban.type}>{ban.reason}, <Ago at={ban.at} /></Line>)}</ul>
          <Link href="/control-panel/admin/appeals" className="text-primary underline underline-offset-4">{text({ en: "Change it under Bans", de: "Unter Sperren ändern" })}</Link>
        </>
      )}
    </div>
  )
}

/** Shown only on request, because every look is written into the log of the account. */
function SignIns({ id }: { id: string }) {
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
