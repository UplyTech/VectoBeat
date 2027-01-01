"use client"

import { useRouter } from "next/navigation"
import { LifeBuoy, Settings } from "lucide-react"
import { DISCORD_BOT_INVITE_URL, buildDiscordLoginUrl } from "@/lib/config"
import { PanelRoom } from "@/components/panel/panel-room"
import { ServerPicker } from "@/components/panel/server-picker"
import { ServerSwitch } from "@/components/panel/server-switch"
import { PanelShell } from "@/components/panel/shell"
import { Tour } from "@/components/panel/tour"
import { areaPath } from "@/components/team/areas"
import type { TeamArea } from "@/lib/team/roles"
import { SavedNote, useServerSettings } from "@/components/panel/use-server-settings"
import { Waiting } from "@/components/trouble/waiting"
import { useTranslatorLink } from "@/components/translate/use-translator-link"
import { useText, useTr } from "@/lib/ui-language"
import { usePluginsOffered } from "@/components/plugin-marketplace"
import { useAddress } from "./_parts/use-address"
import { usePanelPerson } from "./_parts/use-panel-person"
import { useTeamServers } from "./_parts/use-team-servers"
import { useSettingsSocket } from "./_parts/use-settings-socket"
import { useTiers } from "./_parts/use-tiers"
import { plansInNumbers } from "./_parts/plans-in-numbers"
import { serverList } from "./_parts/server-list"
import { panelGroups } from "./_parts/panel-groups"
import { SignInFirst } from "./_parts/sign-in-first"
import { MAIN_CONTENT_ID } from "./_parts/subscription"
import { PanelViews } from "./_parts/panel-views"

export default function ControlPanelPage() {
  const tr = useTr()
  const router = useRouter()
  const text = useText()

  const { selectedGuildId, go, view, picking } = useAddress()

  const {
    user, authToken, adminGuilds, subscriptions, overviewData, serverTiers,
    plansKnown, loading, isAuthorized, authError, fetchOverviewData,
  } = usePanelPerson({ router })

  const teamServers = useTeamServers(user, authToken)

  const translatorLink = useTranslatorLink(Boolean(user))

  const settingsSocket = useSettingsSocket()

  const managesSelected = adminGuilds.some((guild) => String(guild.id) === selectedGuildId) || subscriptions.some((sub) => sub.discordServerId === selectedGuildId)
  const settings = useServerSettings(selectedGuildId, Boolean(user?.id) && managesSelected, settingsSocket)
  const loginHref =
    typeof window !== "undefined"
      ? buildDiscordLoginUrl(`${window.location.origin}/api/auth/discord/callback`)
      : buildDiscordLoginUrl()

  const { guildsWithBot, subscriptionTierByGuild, botGuildIdSet, selectedGuildTier } = useTiers({ overviewData, adminGuilds, subscriptions, serverTiers, selectedGuildId })

  const { overviewActivePlans, overviewMonthlyTotal, showPayNowButton } = plansInNumbers({ overviewData, guildsWithBot, subscriptions })

  const { teamOnly, has, others, server, servers, serverTier } = serverList({
    adminGuilds, plansKnown, subscriptionTierByGuild, botGuildIdSet, teamServers,
    selectedGuildId, selectedGuildTier,
  })

  const handleLogout = () => {
    localStorage.removeItem("discord_token")
    localStorage.removeItem("discord_user_id")
    router.push("/")
  }
  const handleRenewalPayment = () => {
    router.push("/pricing?upgrade=renewal")
  }
  const buildGuildInviteUrl = (guildId: string) => (DISCORD_BOT_INVITE_URL.startsWith("/") ? `${DISCORD_BOT_INVITE_URL}&guild_id=${encodeURIComponent(guildId)}` : DISCORD_BOT_INVITE_URL)

  const groups = panelGroups({ teamOnly, has, others, text, user })
  const open = (id: string, server: string) => (id.startsWith("team:") ? router.push(areaPath(id.slice(5) as TeamArea)) : go(server, id))
  const known = groups.some((group) => group.items.some((item) => item.id === view))
  const shown = known ? view : "start"

  const pluginsOffered = usePluginsOffered()
  const menu = pluginsOffered ? groups : groups.map((group) => ({ ...group, items: group.items.filter((item) => item.id !== "plugins") }))

  if (loading) {
    return <Waiting label={text({ en: "Loading your account", de: "Dein Konto wird geladen" })} className="min-h-dvh" />
  }

  if (!isAuthorized) {
    return <SignInFirst authError={authError} loginHref={loginHref} />
  }

  if (picking || !server) {
    return <ServerPicker servers={servers} inviteUrl={buildGuildInviteUrl} name={user?.discordUsername} onPick={(id) => go(id, "start")} onCheck={() => user?.id && void fetchOverviewData(user.id)} onLogout={handleLogout} />
  }

  const managed = server.team ? null : settings
  const panel = { guildId: server.id, tier: serverTier, state: settings }

  return (
    <PanelRoom
      server={server}
      servers={servers}
      groups={menu}
      userId={user?.id ?? ""}
      socket={settingsSocket}
      accent={has("starter") ? settings.settings.brandingAccentColor : null}
      light={settings.settings.playerLight}
      playlists={has("starter")}
      active={shown}
      onSelect={(id) => open(id, server.id)}
      onServer={(id) => go(id, "start")}
    >
      <PanelShell
        contentId={MAIN_CONTENT_ID}
        groups={menu}
        active={shown}
        place={shown === "start" || shown === "player" ? undefined : server.name}
        onSelect={(id) => open(id, server.id)}
        top={(collapsed) => <ServerSwitch server={server} collapsed={collapsed} onOpen={() => go(null, "start")} />}
        user={{ name: user?.discordUsername, avatarUrl: user?.avatar }}
        onLogout={handleLogout}
        links={[
          ...translatorLink,
          { href: "/account", label: text({ en: "Account", de: "Konto" }), Icon: Settings },
          { href: "/support-desk", label: text({ en: "Support", de: "Support" }), Icon: LifeBuoy },
        ]}
      >
        {managed && <SavedNote state={managed} />}
        {managed?.problem && (
          <p role="alert" className="mb-5 text-amber-300">
            {managed.problem === "load" ? text({ en: "The settings could not be loaded. Please reload the page.", de: "Die Einstellungen ließen sich nicht laden. Bitte lade die Seite neu." }) : text({ en: "That was not saved. Please try again.", de: "Das wurde nicht gespeichert. Bitte versuch es noch einmal." })}
          </p>
        )}
        <Tour view={shown} onOpen={(id) => go(server.id, id)} />
        <PanelViews
          {...{
            shown, server, go, has, settings, serverTier, managed, panel, others, subscriptions,
            overviewActivePlans, overviewMonthlyTotal, showPayNowButton, handleRenewalPayment,
            teamOnly, user,
          }}
        />
      </PanelShell>
    </PanelRoom>
  )

}
