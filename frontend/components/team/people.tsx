"use client"

import { useState } from "react"
import Link from "next/link"
import { Empty } from "@/components/panel/ui"
import type { PeopleFound, Person } from "@/lib/team/people"
import { MEMBERSHIP_TIERS, normalizeTierId } from "@/lib/memberships"
import { useText } from "@/lib/ui-language"
import { Ago, AreaHeader, BackLink, Heading, Line, SearchField, State, useTeamData } from "./parts"
import { Avatar } from "./people/avatar"
import { roleName } from "./people/shared"
import { Details } from "./people/details"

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
