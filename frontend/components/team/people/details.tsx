"use client"

/** Everything about one person. */
import Link from "next/link"
import type { Person } from "@/lib/team/people"
import { isTeamRole, TEAM_ROLES } from "@/lib/team/roles"
import { MEMBERSHIP_TIERS, normalizeTierId } from "@/lib/memberships"
import { useLocale, useText } from "@/lib/ui-language"
import { Ago, Heading, Line, SureButton, useTeamAction } from "../parts"
import { OTHER_ROLES, roleName } from "./shared"
import { Avatar } from "./avatar"
import { SignIns } from "./sign-ins"

export function Details({ person, me, mayRoles, mayBans, reload }: { person: Person; me: string; mayRoles: boolean; mayBans: boolean; reload: () => Promise<void> }) {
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
