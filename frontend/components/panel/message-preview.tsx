"use client"

import Image from "next/image"
import type { ReactNode } from "react"
import { Cover } from "./cover"
import type { MembershipTier } from "@/lib/memberships"
import { TIER_SEQUENCE, defaultServerFeatureSettings, type ServerFeatureSettings } from "@/lib/server-settings"
import { commandLine } from "@/lib/command-names"
import { useText, useUiLanguage } from "@/lib/ui-language"

type Words = { en: string; de: string }
/** Word for word from bot/src/utils/tone.py and bot/src/locales/de.json. */
export const QUEUED: Record<ServerFeatureSettings["botTone"], Words> = {
  casual: { en: "Added to the queue", de: "In der Warteschlange" },
  "matter-of-fact": { en: "Queued", de: "Eingereiht" },
  skull: { en: "💀 One more for the crypt", de: "💀 Noch eins für die Gruft" },
}
const SONGS = [
  { title: "Paper Satellites", author: "Mono Fields", now: "2:41", end: "4:02", bar: 66 },
  { title: "Late Moon", author: "Velvet Exit", now: "0:00", end: "5:16", bar: 2 },
]

/** How the bot answers and how the player looks in Discord, with the settings of this server. */
export function MessagePreview({ settings, tier }: { settings: ServerFeatureSettings; tier: MembershipTier }) {
  const text = useText()
  const language = useUiLanguage()
  const starter = TIER_SEQUENCE.indexOf(tier) >= TIER_SEQUENCE.indexOf("starter")
  const prefix = starter ? settings.customPrefix : defaultServerFeatureSettings.customPrefix
  const tint = starter ? settings.brandingAccentColor : defaultServerFeatureSettings.brandingAccentColor
  const how = {
    one: text({ en: "One message shows the current song and updates itself.", de: "Eine Nachricht zeigt das laufende Lied und aktualisiert sich selbst." }),
    per_song: text({ en: "Every song gets a message of its own. The older ones stay without buttons.", de: "Jedes Lied bekommt eine eigene Nachricht. Die älteren bleiben ohne Knöpfe stehen." }),
    on_request: text({ en: "The bot shows the player only after /nowplaying.", de: "Den Player zeigt der Bot nur nach /nowplaying." }),
  }[settings.playerMessage]
  return (
    <figure className="xl:sticky xl:top-8">
      <div className="space-y-5 rounded-2xl border border-white/10 bg-[#1b1b20] p-4 text-base text-white/85 sm:p-5">
        <Person name="Mila">{settings.prefixEnabled ? `${prefix}play Late Moon` : commandLine("/play Late Moon", language)}</Person>
        <Bot>
          <div className="rounded-md border-l-4 border-[#57f287] bg-[#121215] px-3.5 py-3">
            <p className="font-semibold text-white">{text(QUEUED[settings.botTone])}</p>
            <p>Late Moon, Velvet Exit</p>
            {starter && settings.embedCtaLabel && settings.embedCtaUrl && <p className="mt-1.5 text-[#5ea8ff]">{settings.embedCtaLabel}</p>}
          </div>
        </Bot>
        {settings.playerMessage === "per_song" && (
          <Bot>
            <Player song={SONGS[0]} tint={tint} over />
          </Bot>
        )}
        {settings.playerMessage === "on_request" && <Person name="Jonas">/nowplaying</Person>}
        <Bot>
          <Player song={SONGS[settings.playerMessage === "per_song" ? 1 : 0]} tint={tint} next={settings.playerMessage === "per_song" ? null : "Late Moon"} />
        </Bot>
      </div>
      <figcaption className="mt-3 text-base text-foreground/65">{how}</figcaption>
    </figure>
  )
}

function Person({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f3c13a] font-bold text-black">{name[0]}</span>
      <p className="min-w-0">
        <span className="block font-semibold text-white">{name}</span>
        <span className="break-words">{children}</span>
      </p>
    </div>
  )
}

function Bot({ children }: { children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <Image src="/logo.png" alt="" width={36} height={36} className="size-9 shrink-0 rounded-full" />
      <div className="min-w-0 flex-1">
        <p className="mb-1.5 font-semibold text-white">
          VectoBeat <span className="ml-1 rounded bg-[#5865f2] px-1 py-px align-middle text-sm font-bold">APP</span>
        </p>
        {children}
      </div>
    </div>
  )
}

function Player({ song, tint, next, over }: { song: (typeof SONGS)[number]; tint: string; next?: string | null; over?: boolean }) {
  const text = useText()
  return (
    <div className="rounded-md border-l-4 bg-[#121215] p-3.5" style={{ borderColor: tint }}>
      <Cover title={song.title} url={null} className="aspect-[16/7] h-auto max-h-44 w-full" />
      <p className="mt-3 text-lg font-bold text-white">{song.title}</p>
      <p>{song.author}</p>
      {!over && (
        <>
          <p className="mt-2 flex items-center gap-2.5 text-sm tabular-nums">
            {song.now}
            <span className="h-1 flex-1 rounded-full bg-white/20">
              <span className="block h-full rounded-full bg-white" style={{ width: `${song.bar}%` }} />
            </span>
            {song.end}
          </p>
          <p className="mt-3 text-sm font-semibold text-white">{text({ en: "Up next", de: "Als Nächstes" })}</p>
          <p className="text-sm">{next ?? text({ en: "The queue is empty.", de: "Die Warteschlange ist leer." })}</p>
          <div aria-hidden className="mt-3 flex flex-wrap gap-1.5">
            {["⏯️", "⏭️", "⏹️", "🔉", "🔊", `📜 ${text({ en: "Queue", de: "Warteschlange" })}`, `🎤 ${text({ en: "Lyrics", de: "Liedtext" })}`, "❤️"].map((label) => (
              <span key={label} className="rounded-md bg-white/10 px-2.5 py-1.5 text-sm">
                {label}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
