"use client"

/** State of the bot and access to a server. */
import Link from "next/link"
import type { BotState } from "@/lib/support/customer"
import { useText } from "@/lib/ui-language"
import { Ago, useTeamAction } from "../parts"
import type { Loaded } from "./shared"

/** How the bot was doing when the question was asked, sent along with consent. */
export function StateOfBot({ state, at }: { state: BotState; at: string }) {
  const text = useText()
  const facts = !state.reachable
    ? [text({ en: "the bot did not answer", de: "der Bot hat nicht geantwortet" })]
    : !state.connected
      ? ["missing" in state ? text({ en: "the bot is not on this server", de: "der Bot ist nicht auf diesem Server" }) : text({ en: "in no voice channel", de: "in keinem Sprachkanal" })]
      : [
          "playing" in state && state.playing ? (state.paused ? text({ en: "paused", de: "pausiert" }) : text({ en: "music was playing", de: "Musik lief" })) : text({ en: "nothing was playing", de: "es lief nichts" }),
          "volume" in state && state.volume !== null && text({ en: `volume ${state.volume} %`, de: `Lautstärke ${state.volume} %` }),
          "listeners" in state && state.listeners !== null && text({ en: `${state.listeners} listening`, de: `${state.listeners} hörten zu` }),
          "queue" in state && state.queue !== null && text({ en: `${state.queue} in the queue`, de: `${state.queue} in der Warteschlange` }),
        ]
  return <p className="text-foreground/70">{facts.filter(Boolean).join(", ")} (<Ago at={at} />)</p>
}

export function Access({ id, access, reload }: { id: string; access: Loaded["access"]; reload: () => Promise<void> }) {
  const text = useText()
  const { run, busy } = useTeamAction()
  const ask = async () => {
    if (await run(`/api/team/tickets/${id}/access`, "POST", {}, text({ en: "Asked. The owner decides in the Control Panel.", de: "Angefragt. Der Besitzer entscheidet im Control Panel." }))) await reload()
  }
  if (access?.state === "allowed") return <Link href={`/control-panel/admin/tickets/${id}/panel`} className="btn btn-sm btn-flow justify-self-start">{text({ en: "Look into the panel", de: "Ins Panel sehen" })}</Link>
  if (access?.state === "waiting") return <p className="text-foreground/70">{text({ en: "Asked for a look, no answer yet.", de: "Um Einblick gebeten, noch keine Antwort." })}</p>
  if (access?.state === "never") return <p className="text-foreground/70">{text({ en: "This server does not want us to look into its panel.", de: "Dieser Server möchte nicht, dass wir in sein Panel sehen." })}</p>
  return <button type="button" disabled={busy} onClick={() => void ask()} className="btn btn-sm btn-line justify-self-start disabled:opacity-50">{text({ en: "Ask for a look into the panel", de: "Um Einblick ins Panel bitten" })}</button>
}
