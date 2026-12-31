"use client"

import { useEffect, useRef } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowRight, Disc3, Plus } from "lucide-react"
import { ServerIcon, type PanelServer } from "./server-switch"
import { usePlayingEverywhere } from "./use-playing-everywhere"
import { LanguageSwitch } from "@/components/site/language-switch"
import { SmartLink } from "@/components/site/smart-link"
import { LINKS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"

/** First thing after signing in: which server is it about? */
export function ServerPicker({ servers, inviteUrl, name, onPick, onCheck, onLogout }: { servers: PanelServer[]; inviteUrl: (id: string) => string; name?: string | null; onPick: (id: string) => void; /** Looks again which servers have the bot */ onCheck: () => void; onLogout: () => void }) {
  const text = useText()
  const ready = servers.filter((server) => server.hasBot)
  const missing = servers.filter((server) => !server.hasBot)
  const playing = usePlayingEverywhere(ready.map((server) => server.id))
  // People come back from Discord after inviting the bot.
  const check = useRef(onCheck)
  useEffect(() => {
    check.current = onCheck
  })
  useEffect(() => {
    const back = () => document.visibilityState === "visible" && check.current()
    document.addEventListener("visibilitychange", back)
    return () => document.removeEventListener("visibilitychange", back)
  }, [])
  return (
    <div className="wrap flex min-h-dvh flex-col py-6">
      <header className="flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2.5" aria-label="VectoBeat">
          <Image src="/logo.png" alt="" width={44} height={44} priority />
          <span className="font-display hidden text-xl font-extrabold sm:inline">VectoBeat</span>
        </Link>
        <span className="flex items-center gap-2">
          <LanguageSwitch />
          <Link href="/account" className="btn btn-sm btn-quiet">
            {text(LINKS.account.label)}
          </Link>
          <button type="button" onClick={onLogout} className="btn btn-sm btn-quiet">
            {text({ en: "Sign out", de: "Abmelden" })}
          </button>
        </span>
      </header>
      <main id="control-panel-main" data-room className="py-14 md:py-20">
        <h1 className="text-4xl font-extrabold sm:text-6xl">{name ? text({ en: `Hi ${name}. Which server?`, de: `Hi ${name}. Welcher Server?` }) : text({ en: "Which server?", de: "Welcher Server?" })}</h1>
        {ready.length > 0 && (
          <ul className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ready.map((server) => (
              <li key={server.id}>
                <button type="button" onClick={() => onPick(server.id)} className="group flex w-full items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left transition-colors hover:border-primary">
                  <ServerIcon server={server} className="size-16 rounded-2xl text-2xl" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xl font-semibold group-hover:text-primary">{server.name}</span>
                    <span className="block text-foreground/60">{server.team ? text({ en: "You are in the team", de: "Du bist im Team" }) : server.plan}</span>
                    {playing[server.id] !== undefined && (
                      <span className="mt-0.5 flex items-center gap-1.5 text-base">
                        {playing[server.id] ? (
                          <>
                            <Disc3 aria-hidden size={15} className="shrink-0 text-primary" />
                            <span className="truncate">{text({ en: `Playing ${playing[server.id]}`, de: `Es läuft ${playing[server.id]}` })}</span>
                          </>
                        ) : (
                          <span className="text-foreground/60">{text({ en: "Nothing is playing", de: "Gerade läuft nichts" })}</span>
                        )}
                      </span>
                    )}
                  </span>
                  <ArrowRight className="shrink-0 text-foreground/55 transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <h2 className="mt-14 text-2xl font-extrabold sm:text-3xl">{missing.length > 0 ? text({ en: "The bot is still missing here", de: "Hier fehlt der Bot noch" }) : text({ en: "One more server?", de: "Noch ein Server?" })}</h2>
        <ul className="mt-5 border-t border-border">
          {missing.map((server) => (
            <li key={server.id} className="flex items-center gap-4 border-b border-border py-4">
              <ServerIcon server={server} className="opacity-90" />
              <span className="min-w-0 flex-1 truncate text-lg font-medium">{server.name}</span>
              <a href={inviteUrl(server.id)} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-flow">
                <Plus size={16} /> {text({ en: "Add bot", de: "Bot holen" })}
              </a>
            </li>
          ))}
          {missing.length === 0 && (
            <li className="flex flex-wrap items-center justify-between gap-4 border-b border-border py-4">
              <span className="text-lg text-foreground/70">{text({ en: "You see servers here that you manage on Discord.", de: "Hier stehen Server, die du auf Discord verwaltest." })}</span>
              <SmartLink link={LINKS.invite} className="btn btn-sm btn-flow" />
            </li>
          )}
        </ul>
        {missing.length > 0 && <p className="mt-4 text-foreground/60">{text({ en: "After inviting, come back to this tab. The server moves up within half a minute.", de: "Komm nach dem Einladen in diesen Tab zurück. Der Server rückt binnen einer halben Minute nach oben." })}</p>}
      </main>
    </div>
  )
}
