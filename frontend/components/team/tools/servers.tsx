"use client"

import { Empty } from "@/components/panel/ui"
import { useText } from "@/lib/ui-language"
import { Ago, AreaHeader, Line, State, SureButton, useTeamAction, useTeamData } from "../parts"

type Instance = { id: string; instanceId: string; region: string; status: string; lastHeartbeat: string; meta: { shardId?: number; shards?: number; clusterId?: number } | null }
const SILENT_MS = 5 * 60_000

export function ServersTool() {
  const text = useText()
  const { data, failed, reload } = useTeamData<Instance[]>("/api/admin/federation")
  const { run, busy } = useTeamAction()
  const remove = async (id: string) => {
    if (await run(`/api/admin/federation?id=${encodeURIComponent(id)}`, "DELETE", {}, text({ en: "Removed from the list", de: "Aus der Liste entfernt" }))) await reload()
  }
  return (
    <>
      <AreaHeader area="servers" />
      <State data={data} failed={failed} onRetry={reload}>
        {data?.length === 0 && <Empty title={text({ en: "No bot has reported yet", de: "Noch kein Bot hat sich gemeldet" })} />}
        <ul>
          {data?.map((bot) => {
            const silent = Date.now() - Date.parse(bot.lastHeartbeat) > SILENT_MS
            return (
              <Line
                key={bot.id}
                title={
                  <>
                    <span className={silent ? "text-amber-300" : "text-emerald-400"}>{silent ? text({ en: "Silent", de: "Meldet sich nicht" }) : bot.status === "online" ? text({ en: "Running", de: "Läuft" }) : bot.status}</span>
                    {", "}{bot.region}
                  </>
                }
                side={silent && <SureButton disabled={busy} question={text({ en: "Take it off the list?", de: "Aus der Liste nehmen?" })} yes={text({ en: "Yes", de: "Ja" })} onYes={() => remove(bot.id)}>{text({ en: "Take off the list", de: "Aus der Liste nehmen" })}</SureButton>}
              >
                {text({ en: "Last heard ", de: "Zuletzt gemeldet " })}<Ago at={bot.lastHeartbeat} />
                {bot.meta?.shardId !== undefined && text({ en: `, part ${bot.meta.shardId + 1} of ${bot.meta.shards ?? "?"}`, de: `, Teil ${bot.meta.shardId + 1} von ${bot.meta.shards ?? "?"}` })}
                <span className="block font-mono text-sm text-foreground/50">{bot.instanceId}</span>
              </Line>
            )
          })}
        </ul>
      </State>
    </>
  )
}
