"use client"

import { AlwaysOnAsk } from "./always-on"
import { FeatureSettings } from "./feature-settings"
import { StartSound } from "./start-sound"
import { ViewHeader } from "./ui"
import type { ServerSettingsState } from "./use-server-settings"
import type { MembershipTier } from "@/lib/memberships"
import { useText } from "@/lib/ui-language"

export function SoundView({ guildId, tier, state }: { guildId: string; tier: MembershipTier; state: ServerSettingsState }) {
  const text = useText()
  return (
    <>
      <ViewHeader title={text({ en: "Sound and queue", de: "Klang und Warteschlange" })} intro={text({ en: "Changes are saved at once and apply from the next song.", de: "Änderungen werden gleich gespeichert und gelten ab dem nächsten Lied." })} />
      <div className="space-y-5">
        <StartSound guildId={guildId} />
        <FeatureSettings groups={["streaming", "queue", "filter", "presence"]} loading={state.loading} settings={state.settings} tier={tier} onChange={state.change} hide={state.settings.stayConnected ? ["leaveAfterMinutes"] : []} />
        {tier === "free" && <AlwaysOnAsk guildId={guildId} />}
      </div>
    </>
  )
}
