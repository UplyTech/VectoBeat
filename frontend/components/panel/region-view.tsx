"use client"

import { useCallback, useEffect, useState } from "react"
import { FeatureSettings } from "./feature-settings"
import { Block, PlanLock, ViewHeader } from "./ui"
import { usePanelRequest } from "./use-panel-request"
import type { ServerSettingsState } from "./use-server-settings"
import type { MembershipTier } from "@/lib/memberships"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import { useText } from "@/lib/ui-language"

type Node = { name: string; region?: string | null; available?: boolean | null; players?: number | null; playingPlayers?: number | null }
type Routing = { nodes?: Node[]; player?: { nodeName?: string | null; nodeRegion?: string | null } | null }
const NAMES: Record<string, { en: string; de: string }> = {
  us: { en: "United States", de: "USA" },
  eu: { en: "Europe", de: "Europa" },
  apac: { en: "Asia and Pacific", de: "Asien und Pazifik" },
}

export function RegionView({ guildId, tier, state }: { guildId: string; tier: MembershipTier; state: ServerSettingsState }) {
  const text = useText()
  const ask = usePanelRequest()
  const open = getPlanCapabilities(tier).features.regionalRouting
  const [routing, setRouting] = useState<Routing | null>(null)
  const [failed, setFailed] = useState(false)
  const [moving, setMoving] = useState<"busy" | "done" | "failed" | null>(null)
  const chosen = state.settings.lavalinkRegion
  const region = (id?: string | null) => (id && NAMES[id.toLowerCase()] ? text(NAMES[id.toLowerCase()]) : (id ?? ""))

  const load = useCallback(async () => {
    try {
      setRouting(await ask<Routing>("/api/control-panel/lavalink/nodes", { data: { guildId } }))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [ask, guildId])
  useEffect(() => {
    if (open) void load()
  }, [open, load, chosen])

  const move = async () => {
    setMoving("busy")
    try {
      await ask("/api/control-panel/lavalink/reconcile", { method: "POST", data: { guildId } })
      setMoving("done")
      void load()
    } catch {
      setMoving("failed")
    }
  }

  const now = routing?.player?.nodeRegion
  const waits = Boolean(now && chosen !== "auto" && now.toLowerCase() !== chosen)
  return (
    <>
      <ViewHeader title={text({ en: "Region", de: "Region" })} intro={text({ en: "The closer the server, the sooner the sound arrives.", de: "Je näher der Server, desto schneller kommt der Ton an." })} />
      {!open ? (
        <PlanLock plan="enterprise">{text({ en: "Play the music from Europe, America or Asia, whichever is closest to your people.", de: "Spiel die Musik aus Europa, Amerika oder Asien, je nachdem, wo deine Leute sind." })}</PlanLock>
      ) : (
        <div className="space-y-5">
          <FeatureSettings groups={["region"]} loading={state.loading} settings={state.settings} tier={tier} onChange={state.change} />
          <Block
            title={text({ en: "Where it plays now", de: "Von wo es gerade spielt" })}
            actions={waits && <button type="button" disabled={moving === "busy"} onClick={() => void move()} className="btn btn-sm btn-line disabled:opacity-55">{text({ en: "Move now", de: "Jetzt umziehen" })}</button>}
          >
            <p>
              {now
                ? waits
                  ? text({ en: `From ${region(now)}. Your region is still busy or not reachable.`, de: `Aus ${region(now)}. Deine Region ist noch ausgelastet oder nicht erreichbar.` })
                  : text({ en: `From ${region(now)}.`, de: `Aus ${region(now)}.` })
                : text({ en: "Nothing is playing right now.", de: "Gerade läuft nichts." })}
            </p>
            <p role="status" className="text-foreground/65">
              {moving === "done" && text({ en: "The music moves within a few seconds.", de: "Die Musik zieht in ein paar Sekunden um." })}
              {moving === "failed" && text({ en: "That did not work. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." })}
            </p>
            {failed && <p role="alert" className="mt-3 text-amber-300">{text({ en: "We cannot see the music servers right now.", de: "Wir sehen die Musikserver gerade nicht." })}</p>}
            {Boolean(routing?.nodes?.length) && (
              <ul className="mt-4 border-t border-border/70">
                {routing?.nodes?.map((node) => {
                  const players = node.playingPlayers ?? node.players ?? 0
                  return (
                    <li key={node.name} className="flex flex-wrap justify-between gap-x-6 border-b border-border/70 py-2.5 last:border-0">
                      <span className="font-semibold">{region(node.region) || node.name}</span>
                      <span className={node.available ? "text-foreground/65" : "text-amber-300"}>
                        {!node.available ? text({ en: "Not reachable", de: "Nicht erreichbar" }) : players === 1 ? text({ en: "Plays on 1 server", de: "Spielt auf 1 Server" }) : text({ en: `Plays on ${players} servers`, de: `Spielt auf ${players} Servern` })}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </Block>
        </div>
      )}
    </>
  )
}
