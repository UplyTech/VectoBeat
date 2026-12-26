"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { UserPlus } from "lucide-react"
import { Block, Empty, ViewHeader } from "./ui"
import { ApiError, apiClient } from "@/lib/api-client"
import { readSocketClientAuth } from "@/lib/socket-client-auth"
import type { TeamMember } from "@/lib/panel-team"
import { useText } from "@/lib/ui-language"

const PROBLEMS: Record<string, { en: string; de: string }> = {
  invalid_discord_id: { en: "That is not a Discord user ID. It has 17 to 20 digits.", de: "Das ist keine Discord-Nutzer-ID. Sie hat 17 bis 20 Ziffern." },
  already_in_team: { en: "This person is already in the team.", de: "Diese Person ist schon im Team." },
  team_full: { en: "25 people are the limit.", de: "Mehr als 25 Personen gehen nicht." },
}

export function TeamView({ guildId }: { guildId: string }) {
  const text = useText()
  const [team, setTeam] = useState<TeamMember[] | null>(null)
  const [id, setId] = useState("")
  const [name, setName] = useState("")
  const [error, setError] = useState<string | null>(null)

  const request = useCallback(
    async (body?: Record<string, unknown>) => {
      const { token, discordId } = readSocketClientAuth()
      const headers = { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }
      try {
        const answer = await apiClient<{ team: TeamMember[] }>(body ? "/api/control-panel/team" : `/api/control-panel/team?${new URLSearchParams({ guildId, discordId: discordId ?? "" })}`, {
          credentials: "include",
          headers,
          ...(body ? { method: "PUT", body: JSON.stringify({ guildId, discordId, ...body }) } : {}),
        })
        setTeam(answer.team)
        setError(null)
        return true
      } catch (failure) {
        const code = failure instanceof ApiError ? Object.keys(PROBLEMS).find((key) => failure.message.includes(key)) : undefined
        setError(text(code ? PROBLEMS[code] : { en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }))
        return false
      }
    },
    [guildId, text],
  )
  useEffect(() => void request(), [request])

  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (await request({ member: { discordId: id.trim(), name } })) {
      setId("")
      setName("")
    }
  }

  return (
    <>
      <ViewHeader title={text({ en: "Team", de: "Team" })} intro={text({ en: "Let moderators use player, playlists and history without giving them rights on Discord. They see neither settings nor billing.", de: "Lass Mods Player, Playlists und Verlauf nutzen, ohne ihnen Rechte auf Discord zu geben. Einstellungen und Rechnung sehen sie nicht." })} />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Block title={text({ en: "In the team", de: "Im Team" })}>
          {team?.length === 0 && <Empty title={text({ en: "Just you so far", de: "Bisher nur du" })} />}
          <ul>
            {team?.map((member) => (
              <li key={member.discordId} className="flex items-center gap-3 border-b border-border/70 py-3 last:border-0">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary font-bold text-white">{(member.name || "?")[0].toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{member.name || member.discordId}</span>
                  <span className="block truncate font-mono text-sm text-foreground/55">{member.discordId}</span>
                </span>
                <button type="button" onClick={() => void request({ remove: member.discordId })} aria-label={text({ en: `Remove ${member.name || member.discordId}`, de: `${member.name || member.discordId} entfernen` })} className="btn btn-sm btn-line hover:border-red-400 hover:text-red-400">
                  {text({ en: "Remove", de: "Entfernen" })}
                </button>
              </li>
            ))}
          </ul>
        </Block>
        <Block title={text({ en: "Add someone", de: "Jemanden hinzufügen" })}>
          <form onSubmit={(event) => void add(event)} className="grid gap-4">
            <label className="grid gap-1.5 font-medium">
              {text({ en: "Discord user ID", de: "Discord-Nutzer-ID" })}
              <input value={id} onChange={(event) => setId(event.target.value)} inputMode="numeric" required className="field font-mono" placeholder="123456789012345678" />
              <span className="text-sm font-normal text-foreground/60">{text({ en: "In Discord: turn on developer mode, then hold or right-click the person and choose “Copy user ID”.", de: "In Discord: Entwicklermodus einschalten, dann die Person gedrückt halten oder rechts anklicken und „Nutzer-ID kopieren“ wählen." })}</span>
            </label>
            <label className="grid gap-1.5 font-medium">
              {text({ en: "Name, for your overview", de: "Name, für deinen Überblick" })}
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} className="field" />
            </label>
            {error && <p role="alert" className="text-amber-300">{error}</p>}
            <button type="submit" className="btn btn-flow justify-self-start">
              <UserPlus size={18} /> {text({ en: "Add", de: "Hinzufügen" })}
            </button>
          </form>
        </Block>
      </div>
    </>
  )
}
