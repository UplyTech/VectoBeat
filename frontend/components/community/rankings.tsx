"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import type { BoardRow } from "@/lib/community/boards"
import { Slips } from "@/components/site/blocks"
import { useAuth } from "@/lib/hooks/useAuth"
import type { Words } from "@/lib/i18n/translate"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { useCommunity } from "./use-community"

type Kind = "server" | "friends" | "world"
const KINDS: Array<[Kind, Words]> = [
  ["server", { en: "On my server", de: "Auf meinem Server" }],
  ["friends", { en: "Among friends", de: "Unter Freunden" }],
  ["world", { en: "All servers", de: "Alle Server" }],
]
const EMPTY: Record<Kind, Words> = {
  server: { en: "Nobody on this server wants to be counted yet, or nobody has added a song this month.", de: "Auf diesem Server will noch niemand gezählt werden, oder diesen Monat hat niemand ein Lied hinzugefügt." },
  friends: { en: "Nothing to see yet. It needs friends who let their songs be counted.", de: "Noch nichts zu sehen. Dafür braucht es Freunde, die ihre Lieder zählen lassen." },
  world: { en: "Nobody has signed up for this ranking yet.", de: "Für diese Rangliste hat sich noch niemand gemeldet." },
}

export function Rankings() {
  const text = useText()
  const locale = useLocale()
  const { isLoggedIn, isLoading, user } = useAuth()
  const { ask, problem } = useCommunity()
  const [kind, setKind] = useState<Kind>("server")
  const [server, setServer] = useState("")
  const [answer, setAnswer] = useState<{ key: string; rows: BoardRow[] } | null>(null)
  const [failed, setFailed] = useState<{ key: string; words: string } | null>(null)

  const servers = ((user?.guilds ?? []) as Array<{ id: string; name: string; hasBot?: boolean }>).filter((guild) => guild.hasBot)
  const chosen = server || servers[0]?.id || ""
  const key = kind === "server" ? `server${chosen}` : kind
  const ready = isLoggedIn && (kind !== "server" || Boolean(chosen))
  useEffect(() => {
    if (!ready) return
    let stale = false
    ask<{ rows: BoardRow[] }>("/api/community/boards", { data: { kind, server: kind === "server" ? chosen : undefined } }).then(
      ({ rows }) => !stale && setAnswer({ key, rows }),
      (error) => !stale && setFailed({ key, words: problem(error) }),
    )
    return () => {
      stale = true
    }
  }, [ask, problem, ready, kind, chosen, key])

  if (isLoading) return <p role="status" className="wrap pb-20 text-foreground/70">{text({ en: "One moment …", de: "Einen Moment …" })}</p>
  if (!isLoggedIn) {
    return (
      <div className="wrap pb-24">
        <Slips
          level="h2"
          className="mb-12"
          items={[
            [text(KINDS[0][1]), text({ en: "Who has added the most songs this month, on each server that you are on.", de: "Wer diesen Monat die meisten Lieder hinzugefügt hat, auf jedem Server, auf dem du bist." })],
            [text(KINDS[1][1]), text({ en: "The same among the people you have added as friends here. Bragging included.", de: "Dasselbe unter den Leuten, die du hier als Freunde hast. Angeben inbegriffen." })],
            [text(KINDS[2][1]), text({ en: "Only for those who sign up for it. Nobody ends up here by accident.", de: "Nur für die, die sich dafür melden. Aus Versehen landet hier niemand." })],
          ]}
        />
        <p className="max-w-[56ch] text-lg text-foreground/80">{text({ en: "Rankings show names of people from your servers and of your friends. So you have to sign in for them.", de: "In den Ranglisten stehen Namen von Leuten auf deinen Servern und von deinen Freunden. Dafür musst du dich anmelden." })}</p>
        <Link href="/login?next=/ranking" className="btn btn-flow mt-6">{text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}</Link>
      </div>
    )
  }

  const rows = answer?.key === key ? answer.rows : null
  const wrong = failed?.key === key ? failed.words : null
  const most = rows?.[0]?.songs ?? 1
  return (
    <section className="wrap max-w-4xl pb-20 xl:max-w-6xl">
      <div role="tablist" aria-label={text({ en: "Which ranking", de: "Welche Rangliste" })} className="flex flex-wrap gap-x-7 gap-y-1">
        {KINDS.map(([id, words]) => <button key={id} type="button" role="tab" aria-selected={kind === id} onClick={() => setKind(id)} className={cn("font-display min-h-11 border-b-4 text-xl font-extrabold sm:text-2xl", kind === id ? "border-primary" : "border-transparent text-foreground/55 hover:text-foreground")}>{text(words)}</button>)}
      </div>
      <div role="tabpanel" className="mt-8">
        {kind === "server" && servers.length > 1 && (
          <select value={chosen} onChange={(event) => setServer(event.target.value)} aria-label={text({ en: "Server", de: "Server" })} className="field mb-6 w-auto max-w-full">
            {servers.map((guild) => <option key={guild.id} value={guild.id}>{guild.name}</option>)}
          </select>
        )}
        {kind === "server" && servers.length === 0 ? (
          <p className="text-lg text-foreground/75">{text({ en: "VectoBeat is on none of your servers yet.", de: "VectoBeat ist noch auf keinem deiner Server." })}</p>
        ) : wrong ? (
          <p role="alert" className="text-lg text-amber-300">{wrong}</p>
        ) : !rows ? (
          <p role="status" className="text-foreground/70">{text({ en: "One moment …", de: "Einen Moment …" })}</p>
        ) : rows.length === 0 ? (
          <p className="max-w-[56ch] text-lg text-foreground/75">{text(EMPTY[kind])}</p>
        ) : (
          <ol>
            {rows.map((row, index) => (
              <li key={`${row.name}${index}`} className={cn("grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-4 border-t border-border py-4", row.me && "text-primary")}>
                <span className={cn("font-display font-extrabold tabular-nums", index < 3 ? "text-4xl" : "text-2xl opacity-60")}>{index + 1}</span>
                <span className="min-w-0">
                  <span className="block truncate text-xl font-semibold">{row.handle ? <Link href={`/profile/${encodeURIComponent(row.handle)}`} className="hover:text-primary">{row.name}</Link> : row.name}</span>
                  <span aria-hidden className="mt-2 block h-1.5 rounded-full bg-current opacity-70" style={{ width: `${Math.max(2, Math.round((row.songs / most) * 100))}%` }} />
                </span>
                <span className="text-lg tabular-nums">{row.songs.toLocaleString(locale)} <span className="text-foreground/60">{row.songs === 1 ? text({ en: "song", de: "Lied" }) : text({ en: "songs", de: "Lieder" })}</span></span>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-8 max-w-[62ch] text-foreground/70">
          {text({ en: "You want to be in here? Switch on counting under ", de: "Du willst dabei sein? Schalte das Mitzählen bei den " })}
          <Link href="/achievements" className="text-primary underline underline-offset-4">{text({ en: "Achievements", de: "Erfolgen" })}</Link>
          {text({ en: ". For the ranking over all servers there is a separate switch in ", de: " ein. Für die Rangliste über alle Server gibt es einen eigenen Schalter in " })}
          <Link href="/profile/edit" className="text-primary underline underline-offset-4">{text({ en: "your profile", de: "deinem Profil" })}</Link>.
        </p>
      </div>
    </section>
  )
}
