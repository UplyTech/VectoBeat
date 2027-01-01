"use client"

/** The page that is open. */
import type { MembershipTier } from "@/lib/memberships"
import type { ServerFeatureSettings } from "@/lib/server-settings"
import { CommandsView } from "@/components/panel/commands-view"
import { ApiKeysView } from "@/components/panel/api-keys-view"
import { ConnectionsView } from "@/components/panel/connections-view"
import { AutomationView } from "@/components/panel/automation-view"
import { CareView } from "@/components/panel/care-view"
import { CopyView } from "@/components/panel/copy-view"
import { DataView } from "@/components/panel/data-view"
import { RightsView } from "@/components/panel/dj-view"
import { HelpView } from "@/components/panel/help-view"
import { HistoryView } from "@/components/panel/history-view"
import { LookView } from "@/components/panel/look-view"
import { MoveView } from "@/components/panel/move-view"
import { PlanView } from "@/components/panel/plan-view"
import { PlayerView } from "@/components/panel/player-view"
import { PlaylistsView } from "@/components/panel/playlists-view"
import { RegionView } from "@/components/panel/region-view"
import { ScheduleView } from "@/components/panel/schedule-view"
import { SecurityView } from "@/components/panel/security-view"
import type { PanelServer } from "@/components/panel/server-switch"
import { ShareView } from "@/components/panel/share-view"
import { SongSources } from "@/components/panel/song-sources"
import { SoundView } from "@/components/panel/sound-view"
import { StartView } from "@/components/panel/start-view"
import { StatsView } from "@/components/panel/stats-view"
import { TeamView } from "@/components/panel/team-view"
import { PlanLock, ViewHeader } from "@/components/panel/ui"
import { useText, useTr } from "@/lib/ui-language"
import { PluginMarketplace } from "@/components/plugin-marketplace"
import type { Subscription } from "./subscription"

export const PanelViews = ({
  shown, server, go, has, settings, serverTier, managed, panel, others, subscriptions,
  overviewActivePlans, overviewMonthlyTotal, showPayNowButton, handleRenewalPayment,
  teamOnly, user,
}: {
  shown: string
  server: PanelServer
  go: (guild: string | null, nextView: string) => void
  has: (needed: MembershipTier) => boolean
  settings: { settings: ServerFeatureSettings; loading: boolean; problem: "load" | "save" | null; paused: boolean; saved: { id: number; back: Partial<ServerFeatureSettings> | null } | null; change: (updates: Partial<ServerFeatureSettings>) => void; goBack: (back: Partial<ServerFeatureSettings>) => void; adopt: (next: Partial<ServerFeatureSettings>) => void }
  serverTier: "free" | "starter" | "pro" | "enterprise"
  managed: { settings: ServerFeatureSettings; loading: boolean; problem: "load" | "save" | null; paused: boolean; saved: { id: number; back: Partial<ServerFeatureSettings> | null } | null; change: (updates: Partial<ServerFeatureSettings>) => void; goBack: (back: Partial<ServerFeatureSettings>) => void; adopt: (next: Partial<ServerFeatureSettings>) => void } | null
  panel: { guildId: string; tier: "free" | "starter" | "pro" | "enterprise"; state: { settings: ServerFeatureSettings; loading: boolean; problem: "load" | "save" | null; paused: boolean; saved: { id: number; back: Partial<ServerFeatureSettings> | null } | null; change: (updates: Partial<ServerFeatureSettings>) => void; goBack: (back: Partial<ServerFeatureSettings>) => void; adopt: (next: Partial<ServerFeatureSettings>) => void } }
  others: PanelServer[]
  subscriptions: Subscription[]
  overviewActivePlans: any
  overviewMonthlyTotal: any
  showPayNowButton: boolean
  handleRenewalPayment: () => void
  teamOnly: boolean
  user: any
}) => {
  const text = useText()
  const tr = useTr()

  return (
    <>{shown === "start" && <StartView key={server.id} server={server} onOpen={(id) => go(server.id, id)} />}
      {shown === "player" && <PlayerView key={server.id} server={server} />}
      {shown === "playlists" && <PlaylistsView key={server.id} guildId={server.id} unlocked={has("starter")} />}
      {shown === "history" && <HistoryView key={server.id} guildId={server.id} playlists={has("starter")} />}
      {shown === "schedule" && <ScheduleView key={server.id} guildId={server.id} unlocked={has("pro")} />}
      {shown === "commands" && <CommandsView accent={settings.settings.brandingAccentColor} />}
      {shown === "stats" && (
        <StatsView key={server.id} guildId={server.id}>
          <SongSources guildId={server.id} />
        </StatsView>
      )}
      {shown === "share" && <ShareView key={server.id} guildId={server.id} server={server.name} />}
      {shown === "dj" && <RightsView key={server.id} guildId={server.id} tier={serverTier} state={managed} />}
      {shown === "team" && <TeamView key={server.id} guildId={server.id} />}

      {shown === "sound" && <SoundView key={server.id} {...panel} />}
      {shown === "look" && <LookView key={server.id} {...panel} />}
      {shown === "automation" && <AutomationView key={server.id} {...panel} />}
      {shown === "connections" && <ConnectionsView key={server.id} guildId={server.id} api={has("pro")} onOpen={(id) => go(server.id, id)} />}
      {shown === "move" && <MoveView key={server.id} {...panel} onOpen={(id) => go(server.id, id)} />}
      {shown === "region" && <RegionView key={server.id} {...panel} />}
      {shown === "copy" && <CopyView key={server.id} server={server} others={others} />}
      {shown === "plugins" && (
        <>
          <ViewHeader title={tr("Plugins")} intro={tr("Extensions for this server.")} />
          <PluginMarketplace guildId={server.id} />
        </>
      )}
      {shown === "data" && <DataView key={server.id} {...panel} />}
      {shown === "api" && <ApiKeysView key={server.id} guildId={server.id} locked={!has("pro")} expiryDays={settings.settings.apiTokenTtlDays} onExpiryDays={(apiTokenTtlDays) => settings.adopt({ apiTokenTtlDays })} />}
      {shown === "security" &&
        (has("pro") ? (
          <SecurityView key={server.id} guildId={server.id} />
        ) : (
          <>
            <ViewHeader title={text({ en: "Security log", de: "Sicherheitsprotokoll" })} intro={text({ en: "Who changed what, and when.", de: "Wer was geändert hat, und wann." })} />
            <PlanLock plan="pro">{text({ en: "See every change with name and time, and take the list with you as a table.", de: "Sieh jede Änderung mit Name und Uhrzeit und nimm die Liste als Tabelle mit." })}</PlanLock>
          </>
        ))}
      {shown === "plan" && (
        <PlanView
          key={server.id}
          guildId={server.id}
          tier={serverTier}
          subscription={subscriptions.find((entry) => entry.discordServerId === server.id) ?? null}
          total={{ plans: overviewActivePlans, monthly: overviewMonthlyTotal }}
          dueSoon={showPayNowButton}
          onPay={handleRenewalPayment} />
      )}
      {shown === "help" && <HelpView key={server.id} guildId={server.id} server={server.name} owner={!teamOnly} />}
      {shown === "care" && <CareView key={server.id} guildId={server.id} server={server.name} email={user?.email} tier={serverTier} />}</>
  )
}
