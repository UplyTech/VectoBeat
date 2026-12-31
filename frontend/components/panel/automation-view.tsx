"use client"

import { useEffect, useState } from "react"
import { FeatureSettings } from "./feature-settings"
import { RulesBlock } from "./rules-block"
import { eventWords, foldRepeats, type LogEvent } from "./security-log"
import { PlayOn } from "./start-sound"
import { Block, Empty, ViewHeader } from "./ui"
import { usePanelRequest } from "./use-panel-request"
import type { ServerSettingsState } from "./use-server-settings"
import type { MembershipTier } from "@/lib/memberships"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import { useLocale, useText, useTr } from "@/lib/ui-language"

export function AutomationView({ guildId, tier, state }: { guildId: string; tier: MembershipTier; state: ServerSettingsState }) {
  const text = useText()
  const plan = getPlanCapabilities(tier).serverSettings
  const { settings } = state
  return (
    <>
      <ViewHeader title={text({ en: "Automation", de: "Automatisierung" })} intro={text({ en: "What the bot does without being asked.", de: "Was der Bot tut, ohne dass jemand fragt." })} />
      <div className="space-y-5">
        {!state.loading && <FeatureSettings groups={["itself"]} loading={false} settings={settings} tier={tier} onChange={state.change} />}
        <RulesBlock guildId={guildId} locked={tier === "free"} />
        <FeatureSettings
          groups={["automation"]}
          loading={state.loading}
          settings={settings}
          tier={tier}
          onChange={state.change}
          hide={settings.automationLevel === "off" ? ["aiRecommendations", "automationWindow"] : ["aiRecommendations"]}
          extra={{ automation: <PlayOn guildId={guildId} locked={!plan.aiRecommendations} allowed={settings.aiRecommendations} onSaved={(aiRecommendations) => state.adopt({ aiRecommendations })} /> }}
        />
        {!state.loading && <FeatureSettings groups={["security"]} loading={false} settings={settings} tier={tier} onChange={state.change} />}
        {plan.maxAutomationLevel !== "off" && <Lately guildId={guildId} />}
      </div>
    </>
  )
}

function Lately({ guildId }: { guildId: string }) {
  const text = useText()
  const tr = useTr()
  const locale = useLocale()
  const ask = usePanelRequest()
  const [events, setEvents] = useState<LogEvent[] | null>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let stale = false
    ask<{ actions?: any[] }>("/api/control-panel/automation-actions", { data: { guildId, limit: 50 } })
      // Settings that people changed are in the security log.
      .then((answer) => !stale && setEvents((answer.actions ?? []).filter((entry) => entry.action !== "settings_changed").map((entry) => ({ id: entry.id, kind: "bot", action: entry.action, actor: null, createdAt: entry.createdAt, metadata: entry.metadata ?? null }))))
      .catch(() => !stale && setFailed(true))
    return () => {
      stale = true
    }
  }, [ask, guildId])
  return (
    <Block title={text({ en: "What the bot did lately", de: "Was der Bot zuletzt getan hat" })}>
      {failed && <p role="alert" className="text-amber-300">{text({ en: "The list could not be loaded.", de: "Die Liste ließ sich nicht laden." })}</p>}
      {!events && !failed && <p role="status" className="text-foreground/60">{text({ en: "Loading …", de: "Wird geladen …" })}</p>}
      {events?.length === 0 && <Empty title={text({ en: "Nothing yet", de: "Noch nichts" })} />}
      <ul>
        {foldRepeats(events ?? []).slice(0, 10).map((event) => (
          <li key={event.id} className="flex flex-wrap justify-between gap-x-6 border-b border-border/70 py-2.5 last:border-0">
            <span>
              {eventWords(event, text, tr)}
              {event.times > 1 && <span className="text-foreground/60"> ({text({ en: `${event.times} times`, de: `${event.times}-mal` })})</span>}
            </span>
            <time dateTime={event.createdAt} className="text-foreground/60">
              {new Date(event.createdAt).toLocaleString(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
            </time>
          </li>
        ))}
      </ul>
    </Block>
  )
}
