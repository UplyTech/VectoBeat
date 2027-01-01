"use client"

/** Sign in and choose a server. */
import { SiDiscord } from "react-icons/si"
import { Frame, Notice } from "./parts"
import { ServerIcon } from "@/components/panel/server-switch"
import { SmartLink } from "@/components/site/smart-link"
import { buildDiscordLoginUrl } from "@/lib/config"
import { LINKS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { pathFor, type Server } from "./requests"

export function SignIn({ guildId }: { guildId: string | null }) {
  const text = useText()
  return (
    <a href={buildDiscordLoginUrl(pathFor(guildId))} className="btn btn-lg btn-flow">
      <SiDiscord aria-hidden size={22} /> {text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}
    </a>
  )
}

export function Pick({ servers, onPick, onAgain }: { servers: Server[]; onPick: (id: string) => void; onAgain: () => void }) {
  const text = useText()
  if (!servers.length) {
    return (
      <Frame>
        <Notice
          title={text({ en: "The bot is not on your server yet.", de: "Der Bot ist noch nicht auf deinem Server." })}
          actions={
            <>
              <SmartLink link={LINKS.invite} className="btn btn-lg btn-flow" />
              <button type="button" onClick={onAgain} className="btn btn-lg btn-line">
                {text({ en: "Check again", de: "Nochmal prüfen" })}
              </button>
            </>
          }
        >
          {text({ en: "Add it first. If you have just done that, give it half a minute and check again.", de: "Hol ihn zuerst dazu. Falls du das gerade getan hast, gib ihm eine halbe Minute und prüf nochmal." })}
        </Notice>
      </Frame>
    )
  }
  return (
    <Frame>
      <section className="my-auto py-8">
        <h1 className="text-4xl font-extrabold sm:text-6xl">{text({ en: "Which server is it about?", de: "Um welchen Server geht es?" })}</h1>
        <ul className="mt-9 grid max-w-3xl gap-3 sm:grid-cols-2">
          {servers.map((server) => (
            <li key={server.id}>
              <button type="button" onClick={() => onPick(server.id)} className="group flex w-full items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left transition-colors hover:border-primary">
                <ServerIcon server={server} className="size-16 rounded-2xl text-2xl" />
                <span className="min-w-0 truncate text-xl font-semibold group-hover:text-primary">{server.name}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    </Frame>
  )
}
