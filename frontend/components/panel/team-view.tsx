"use client"

import { useCallback, useEffect, useState, type FormEvent } from "react"
import { Link2 } from "lucide-react"
import { CopyLink } from "./copy-link"
import { Block, Empty, ViewHeader } from "./ui"
import { useUndo } from "./undo"
import { usePanelRequest } from "./use-panel-request"
import { ApiError } from "@/lib/api-client"
import type { TeamMember } from "@/lib/panel-team"
import { useLocale, useText } from "@/lib/ui-language"

const PROBLEMS: Record<string, { en: string; de: string }> = {
  invalid_discord_id: { en: "That is not a Discord user ID. It has 17 to 20 digits.", de: "Das ist keine Discord-Nutzer-ID. Sie hat 17 bis 20 Ziffern." },
  already_in_team: { en: "This person is already in the team.", de: "Diese Person ist schon im Team." },
  team_full: { en: "25 people are the limit.", de: "Mehr als 25 Personen gehen nicht." },
}

export function TeamView({ guildId }: { guildId: string }) {
  const text = useText()
  const locale = useLocale()
  const ask = usePanelRequest()
  const { say } = useUndo()
  const [team, setTeam] = useState<TeamMember[] | null>(null)
  const [invite, setInvite] = useState<{ code: string; expiresAt: string } | null>(null)
  const [id, setId] = useState("")
  const [name, setName] = useState("")
  const [error, setError] = useState<string | null>(null)

  const attempt = useCallback(
    async (work: () => Promise<void>) => {
      try {
        await work()
        setError(null)
        return true
      } catch (failure) {
        const code = failure instanceof ApiError ? Object.keys(PROBLEMS).find((key) => failure.message.includes(key)) : undefined
        setError(text(code ? PROBLEMS[code] : { en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." }))
        return false
      }
    },
    [text],
  )
  const send = useCallback((data: Record<string, unknown>) => attempt(async () => setTeam((await ask<{ team: TeamMember[] }>("/api/control-panel/team", { method: "PUT", data: { guildId, ...data } })).team)), [ask, attempt, guildId])
  useEffect(() => void attempt(async () => setTeam((await ask<{ team: TeamMember[] }>("/api/control-panel/team", { data: { guildId } })).team)), [ask, attempt, guildId])

  const createInvite = () => attempt(async () => setInvite(await ask("/api/control-panel/team/invite", { method: "POST", data: { guildId } })))
  const add = async (event: FormEvent) => {
    event.preventDefault()
    if (await send({ member: { discordId: id.trim(), name } })) {
      setId("")
      setName("")
    }
  }
  const remove = async (member: TeamMember) => {
    if (await send({ remove: member.discordId })) {
      const who = member.name || member.discordId
      say(text({ en: `${who} is no longer in the team.`, de: `${who} ist nicht mehr im Team.` }), () => send({ member }))
    }
  }

  return (
    <>
      <ViewHeader title={text({ en: "Team", de: "Team" })} intro={text({ en: "Let moderators use player, playlists and history without giving them rights on Discord. They see neither settings nor billing.", de: "Lass Mods Player, Playlists und Verlauf nutzen, ohne ihnen Rechte auf Discord zu geben. Einstellungen und Rechnung sehen sie nicht." })} />
      {error && <p role="alert" className="mb-5 text-amber-300">{error}</p>}
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Block title={text({ en: "In the team", de: "Im Team" })}>
          {team?.length === 0 && <Empty title={text({ en: "Just you so far", de: "Bisher nur du" })} />}
          <ul>
            {team?.map((member) => (
              <li key={member.discordId} className="flex items-center gap-3 border-b border-border/70 py-3 last:border-0">
                <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary font-bold text-white">{(member.name || "?")[0].toUpperCase()}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold">{member.name || member.discordId}</span>
                  {member.addedAt && <span className="block truncate text-sm text-foreground/60">{text({ en: "Since ", de: "Seit " })}{new Date(member.addedAt).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric" })}</span>}
                </span>
                <button type="button" onClick={() => void remove(member)} aria-label={text({ en: `Remove ${member.name || member.discordId}`, de: `${member.name || member.discordId} entfernen` })} className="btn btn-sm btn-line hover:border-red-400 hover:text-red-400">
                  {text({ en: "Remove", de: "Entfernen" })}
                </button>
              </li>
            ))}
          </ul>
        </Block>
        <Block title={text({ en: "Invite by link", de: "Mit einem Link einladen" })} note={text({ en: "Whoever opens it and is on your Discord server joins the team.", de: "Wer ihn öffnet und auf deinem Discord-Server ist, kommt ins Team." })}>
          {invite ? (
            <div className="grid gap-3">
              <p>{text({ en: "Valid until ", de: "Gültig bis " })}{new Date(invite.expiresAt).toLocaleString(locale, { weekday: "long", hour: "2-digit", minute: "2-digit" })}{text({ en: ". A new link ends this one.", de: ". Ein neuer Link beendet diesen." })}</p>
              <div className="flex flex-wrap gap-2.5">
                <CopyLink path={`/control-panel/join?guild=${guildId}#${invite.code}`} label={text({ en: "Copy link", de: "Link kopieren" })} className="btn btn-flow" />
                <button type="button" onClick={() => void createInvite()} className="btn btn-line">
                  {text({ en: "New link", de: "Neuer Link" })}
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => void createInvite()} className="btn btn-flow">
              <Link2 size={18} /> {text({ en: "Create a link for 24 hours", de: "Link für 24 Stunden erstellen" })}
            </button>
          )}
          <details className="mt-6 border-t border-border/70 pt-4">
            <summary className="min-h-6 cursor-pointer font-medium text-foreground/80 hover:text-foreground">{text({ en: "Rather with a user ID", de: "Lieber mit Nutzer-ID" })}</summary>
            <form onSubmit={(event) => void add(event)} className="mt-4 grid gap-4">
              <label className="grid gap-1.5 font-medium">
                {text({ en: "Discord user ID", de: "Discord-Nutzer-ID" })}
                <input value={id} onChange={(event) => setId(event.target.value)} inputMode="numeric" required className="field font-mono" placeholder="123456789012345678" />
                <span className="text-sm font-normal text-foreground/60">{text({ en: "In Discord: turn on developer mode, then hold or right-click the person and choose “Copy user ID”.", de: "In Discord: Entwicklermodus einschalten, dann die Person gedrückt halten oder rechts anklicken und „Nutzer-ID kopieren“ wählen." })}</span>
              </label>
              <label className="grid gap-1.5 font-medium">
                {text({ en: "Name, for your overview", de: "Name, für deinen Überblick" })}
                <input value={name} onChange={(event) => setName(event.target.value)} maxLength={40} className="field" />
              </label>
              <button type="submit" className="btn btn-line justify-self-start">
                {text({ en: "Add", de: "Hinzufügen" })}
              </button>
            </form>
          </details>
        </Block>
      </div>
    </>
  )
}
