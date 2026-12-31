"use client"

import { useCallback, useEffect, useState, type ReactNode } from "react"
import Link from "next/link"
import { ACHIEVEMENTS, CATEGORIES, LEVELS, fillStep, metalOf, taskOf, type Achievement, type Category } from "@/lib/community/achievements"
import type { Unlock } from "@/lib/community/achievement-store"
import { useAuth } from "@/lib/hooks/useAuth"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { Emblem } from "./emblem"
import { PointsAccount, type Points } from "./points-account"
import { useCommunity } from "./use-community"

type Own = { unlocked: Unlock[]; counts: Record<string, number>; musicOn: boolean | null; points: Points; servers: Array<{ id: string; name: string; unlocked: Unlock[] }> }

const TILTS = ["-rotate-3", "rotate-2", "-rotate-1", "rotate-3", "-rotate-2", "rotate-1"]
const DOTS: Record<string, string> = { bronze: "bg-[#c47a40]", silver: "bg-[#c3cad3]", gold: "bg-[#ecb63a]", platinum: "bg-[#cddaf5]" }

/** Everything there is to win. Guests see how it looks, signed-in people what they have. */
export function AchievementWall({ redeeming }: { redeeming: "plan" | "trial" | null }) {
  const text = useText()
  const { isLoggedIn, isLoading, user } = useAuth()
  const { ask, problem } = useCommunity()
  const [own, setOwn] = useState<Own | null>(null)
  const [serverId, setServerId] = useState("")
  const [failed, setFailed] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const answer = await ask<Own>("/api/community/achievements")
      setOwn(answer)
      setServerId((before) => before || answer.servers[0]?.id || "")
    } catch (error) {
      setFailed(problem(error))
    }
  }, [ask, problem])
  useEffect(() => {
    if (isLoggedIn) void load()
  }, [isLoggedIn, load])

  const countSongs = async () => {
    setFailed(null)
    try {
      await ask("/api/account/music-stats", { method: "POST", data: { step: "on" } })
      await load()
    } catch (error) {
      setFailed(problem(error))
    }
  }

  const server = own?.servers.find((entry) => entry.id === serverId)
  const list = (category: Category, className: string, size: string) => (
    <ul className={className}>
      {ACHIEVEMENTS.filter((entry) => entry.category === category).map((entry, index) => {
        const level = !own ? null : ((entry.of === "server" ? server?.unlocked : own.unlocked)?.find((won) => won.id === entry.id)?.level ?? 0)
        return <Item key={entry.id} entry={entry} level={level} count={entry.of === "person" ? own?.counts[entry.count] : undefined} tilt={category === "music" ? "" : TILTS[index % TILTS.length]} size={size} />
      })}
    </ul>
  )
  const heading = (category: Category, note: ReactNode) => (
    <div className="mb-10 max-w-3xl">
      <h2 className="text-3xl font-extrabold sm:text-5xl">{text(CATEGORIES[category].title)}</h2>
      <p className="mt-3 text-lg opacity-85">{note}</p>
    </div>
  )

  return (
    <>
      {!isLoading && !isLoggedIn && (
        <p className="wrap -mt-6 mb-14 text-lg text-foreground/75">
          {text({ en: "This is how they look in gold. ", de: "So sehen sie in Gold aus. " })}
          <Link href="/login?next=/achievements" className="text-primary underline underline-offset-4">{text({ en: "Sign in", de: "Melde dich an" })}</Link>
          {text({ en: " and see your own.", de: " und sieh deine eigenen." })}
        </p>
      )}
      {failed && <p role="alert" className="wrap mb-10 text-amber-300">{failed}</p>}
      {own && <PointsAccount points={own.points} redeeming={redeeming} servers={(user?.guilds ?? []).filter((guild: { isAdmin?: boolean; hasBot?: boolean }) => guild.isAdmin && guild.hasBot)} onChange={load} />}

      <section className="wrap pb-20">
        {heading("music", text({ en: "From bronze to platinum, for songs that you add. Counted only if you want that.", de: "Von Bronze bis Platin, für Lieder, die du hinzufügst. Gezählt wird nur, wenn du das willst." }))}
        {own?.musicOn === false && (
          <div className="mb-10 flex flex-wrap items-center gap-x-6 gap-y-3">
            <button type="button" onClick={() => void countSongs()} className="btn btn-flow">{text({ en: "Count my songs", de: "Meine Lieder mitzählen" })}</button>
            <span className="max-w-[56ch] text-foreground/70">{text({ en: "From then on the bot counts them under your name on all servers, and your name is in their statistics. You can switch it off at any time, then the counts and these records are gone.", de: "Ab dann zählt der Bot sie auf allen Servern unter deinem Namen, und dein Name steht dort in der Statistik. Ausschalten kannst du es jederzeit, dann sind die Zahlen und diese Platten weg." })}</span>
          </div>
        )}
        {/* The records stand on a board. */}
        {list("music", "grid grid-cols-3 gap-x-4 gap-y-12 sm:gap-x-10 max-sm:[&_h3]:text-base max-sm:[&_h3]:leading-tight max-sm:[&_p]:text-sm [&_[data-art]]:border-b-[10px] [&_[data-art]]:border-[#4a2d18] [&_[data-art]]:pb-1", "w-full sm:max-w-60")}
      </section>

      <section className="bg-[#2a1156] py-20 text-white [background-image:repeating-linear-gradient(38deg,rgba(0,0,0,.13)_0_1.5px,transparent_1.5px_5px)]">
        <div className="wrap">
          {heading("server", text({ en: "They belong to the whole server, from everything that plays there. Nobody has to be counted by name for that.", de: "Sie gehören dem ganzen Server, für alles, was dort läuft. Dafür muss niemand mit Namen gezählt werden." }))}
          {own && own.servers.length > 0 && (
            <label className="mb-10 flex flex-wrap items-center gap-3">
              {text({ en: "Server", de: "Server" })}
              <select value={serverId} onChange={(event) => setServerId(event.target.value)} className="field w-auto max-w-full">
                {own.servers.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
              </select>
            </label>
          )}
          {own && own.servers.length === 0 && <p className="mb-10 text-lg text-[#e4d8ff]">{text({ en: "None of your servers has a patch yet. The first one comes after ten hours or a hundred songs.", de: "Noch hat keiner deiner Server einen Aufnäher. Den ersten gibt es nach zehn Stunden oder hundert Liedern." })}</p>}
          {list("server", "grid grid-cols-2 gap-x-6 gap-y-12 sm:gap-x-10 lg:grid-cols-3", "w-32 sm:w-44")}
        </div>
      </section>

      <section className="wrap py-20">
        {heading("community", text({ en: "For people who answer, vote and suggest something.", de: "Für Leute, die antworten, abstimmen und etwas vorschlagen." }))}
        {list("community", "grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 lg:grid-cols-4", "w-28 sm:w-36")}
      </section>

      <section className="band bg-[#33166b] py-20 text-white">
        <div className="wrap">
          {heading("evening", text({ en: "One ticket per evening that was different.", de: "Eine Karte für jeden Abend, der anders war." }))}
          {list("evening", "grid gap-x-10 gap-y-6 sm:grid-cols-2 sm:gap-y-12 max-sm:[&>li]:flex max-sm:[&>li]:items-center max-sm:[&>li]:gap-5 max-sm:[&_h3]:mt-0", "w-36 sm:w-72")}
        </div>
      </section>
    </>
  )
}

function Item({ entry, level, count, tilt, size }: { entry: Achievement; /** null for guests */ level: number | null; count?: number; tilt: string; size: string }) {
  const text = useText()
  const locale = useLocale()
  const hidden = Boolean(entry.secret) && !level
  const shown = level === null ? (entry.secret ? 0 : Math.min(3, entry.steps.length)) : level
  const look = metalOf(entry, shown)
  // With everything won there is no next step; then the last one is described.
  const next = Math.min(entry.steps.length, (level ?? 0) + 1)
  const step = entry.steps[next - 1]
  const title = hidden ? text({ en: "Secret", de: "Geheim" }) : text(entry.title)
  return (
    <li>
      <div data-art className="flex shrink-0 items-end sm:min-h-28">
        <Emblem shape={CATEGORIES[entry.category].shape} motif={entry.motif} metal={look} secret={hidden} className={cn(size, tilt)} />
      </div>
      <div className="min-w-0">
      <h3 className="mt-5 text-xl font-semibold">{title}</h3>
      <p className="mt-0.5 opacity-80">
        {hidden ? text({ en: "You find out when it happens.", de: "Das merkst du, wenn es passiert." }) : fillStep(text(taskOf(entry, next)), step, locale)}
        {!hidden && count !== undefined && level !== null && level < entry.steps.length && <span className="whitespace-nowrap">{text({ en: ` (${count.toLocaleString(locale)} so far)`, de: ` (bisher ${count.toLocaleString(locale)})` })}</span>}
      </p>
      {level !== null && level > 0 && entry.steps.length > 1 && (
        <p className="mt-2 flex items-center gap-2">
          <span aria-hidden className="flex gap-1">{LEVELS.map((metal, index) => <span key={metal.id} className={cn("size-3 rounded-full", index < level ? DOTS[metal.id] : "border border-current opacity-35")} />)}</span>
          {text(LEVELS[level - 1].title)}
        </p>
      )}
      </div>
    </li>
  )
}
