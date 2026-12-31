"use client"

import { adoptLoginFromUrl } from "@/lib/login-handoff"
import { useState, useEffect, useCallback, useMemo } from "react"
import { io, type Socket } from "socket.io-client"
import { useRouter } from "next/navigation"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { Shot } from "@/components/site/shot"
import {
  BarChart3,
  Cable,
  CalendarClock,
  CreditCard,
  Disc3,
  Headphones,
  History,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  MessageCircleQuestion,
  ListMusic,
  PackageOpen,
  Palette,
  Puzzle,
  Copy,
  Settings,
  Share2,
  Terminal,
  Users,
  Webhook,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Globe,
} from "lucide-react"
import { DISCORD_BOT_INVITE_URL, buildDiscordLoginUrl } from "@/lib/config"
import { higherTier, MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { TIER_SEQUENCE } from "@/lib/server-settings"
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
import { PanelRoom } from "@/components/panel/panel-room"
import { PlayerView } from "@/components/panel/player-view"
import { PlaylistsView } from "@/components/panel/playlists-view"
import { RegionView } from "@/components/panel/region-view"
import { ScheduleView } from "@/components/panel/schedule-view"
import { SecurityView } from "@/components/panel/security-view"
import { ServerPicker } from "@/components/panel/server-picker"
import { ServerSwitch, type PanelServer } from "@/components/panel/server-switch"
import { ShareView } from "@/components/panel/share-view"
import { PanelShell, type PanelGroup } from "@/components/panel/shell"
import { SongSources } from "@/components/panel/song-sources"
import { SoundView } from "@/components/panel/sound-view"
import { Tour } from "@/components/panel/tour"
import { StartView } from "@/components/panel/start-view"
import { StatsView } from "@/components/panel/stats-view"
import { TeamView } from "@/components/panel/team-view"
import { AREA_GROUPS, areaPath } from "@/components/team/areas"
import { isTeamRole, may, type TeamArea } from "@/lib/team/roles"
import { PlanLock, ViewHeader } from "@/components/panel/ui"
import { SavedNote, useServerSettings } from "@/components/panel/use-server-settings"
import { PageHeader } from "@/components/site/page-header"
import { Waiting } from "@/components/trouble/waiting"
import { T } from "@/components/site/t"
import { useTranslatorLink } from "@/components/translate/use-translator-link"
import { useText, useTr } from "@/lib/ui-language"

import { PluginMarketplace, usePluginsOffered } from "@/components/plugin-marketplace"
import { apiClient } from "@/lib/api-client"
import { socketAuthCallback } from "@/lib/socket-client-auth"

interface Subscription {
  id: string
  name: string
  tier: "free" | "starter" | "pro" | "enterprise"
  status: "active" | "canceled" | "pending"
  currentPeriodStart: string
  currentPeriodEnd: string
  pricePerMonth: number
  discordServerId: string
}

const MAIN_CONTENT_ID = "control-panel-main"
const OLD_TABS: Record<string, string> = { overview: "start", settings: "sound", marketplace: "plugins" }
export default function ControlPanelPage() {
  const tr = useTr()
  const router = useRouter()
  const text = useText()
  const [user, setUser] = useState<any>(null)
  const translatorLink = useTranslatorLink(Boolean(user))
  const [subscriptions, setSubscriptions] = useState<Subscription[]>([])
  const [adminGuilds, setAdminGuilds] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [view, setView] = useState("start")
  const [picking, setPicking] = useState(false)
  const [teamServers, setTeamServers] = useState<Array<{ id: string; name: string; tier: MembershipTier }>>([])
  // The address carries server and page, so links and the back button work.
  useEffect(() => {
    const read = () => {
      const params = new URLSearchParams(window.location.search)
      const tab = params.get("tab")
      setView(params.get("view") ?? (tab ? (OLD_TABS[tab] ?? "start") : "start"))
      setPicking(!params.get("guild"))
      const guild = params.get("guild")
      if (guild) setSelectedGuildId(guild)
    }
    read()
    window.addEventListener("popstate", read)
    return () => window.removeEventListener("popstate", read)
  }, [])
  const go = useCallback((guild: string | null, nextView: string) => {
    const params = new URLSearchParams(guild ? { guild, view: nextView } : {})
    window.history.pushState(null, "", `/control-panel${guild ? `?${params}` : ""}`)
    setView(nextView)
    setPicking(!guild)
    if (guild) setSelectedGuildId(guild)
  }, [])
  const [isAuthorized, setIsAuthorized] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [authToken, setAuthToken] = useState<string | null>(null)
  const [overviewData, setOverviewData] = useState<any>(null)
  const [selectedGuildId, setSelectedGuildId] = useState<string | null>(null)
  const [settingsSocket, setSettingsSocket] = useState<Socket | null>(null)
  const managesSelected = adminGuilds.some((guild) => String(guild.id) === selectedGuildId) || subscriptions.some((sub) => sub.discordServerId === selectedGuildId)
  const settings = useServerSettings(selectedGuildId, Boolean(user?.id) && managesSelected, settingsSocket)
  const loginHref =
    typeof window !== "undefined"
      ? buildDiscordLoginUrl(`${window.location.origin}/api/auth/discord/callback`)
      : buildDiscordLoginUrl()

  /** Until then no plan is named: a wrong "Free" would frighten people who pay. */
  const [plansKnown, setPlansKnown] = useState(false)
  const [serverTiers, setServerTiers] = useState<Record<string, MembershipTier>>({})
  const fetchSubscriptionsForUser = useCallback(async (discordId: string) => {
    try {
      const payload = await apiClient<any>(`/api/subscriptions?userId=${discordId}`, {
        cache: "no-store",
      })
      setSubscriptions(
        (payload?.subscriptions || []).map((sub: any) => ({
          id: sub.id,
          name: sub.name || "Unknown Server",
          tier: sub.tier,
          status: sub.status,
          currentPeriodStart: (sub.currentPeriodStart || sub.current_period_start)?.toString(),
          currentPeriodEnd: (sub.currentPeriodEnd || sub.current_period_end)?.toString(),
          pricePerMonth: Number(sub.pricePerMonth ?? sub.monthly_price ?? 0),
          discordServerId: sub.discordServerId || sub.guild_id,
        })),
      )
      setServerTiers(payload?.serverTiers ?? {})
      setPlansKnown(true)
    } catch (error) {
      console.error("Failed to load subscriptions:", error)
      setSubscriptions([])
    }
  }, [])

  const fetchOverviewData = useCallback(async (discordId: string) => {
    try {
      const payload = await apiClient<any>(`/api/dashboard/overview?discordId=${discordId}&t=${Date.now()}`, {
        cache: "no-store",
      })
      setOverviewData(payload)
    } catch (error) {
      console.error("Failed to load overview data:", error)
      setOverviewData(null)
    }
  }, [])

  const ensureTwoFactor = useCallback(
    (sessionData: any) => {
      // The server decides: requiresTwoFactor is true while this session's challenge is open.
      if (!sessionData.requiresTwoFactor) return true
      router.push(`/two-factor?context=login&username=${encodeURIComponent(sessionData.username || "VectoBeat")}&user_id=${sessionData.id}`)
      return false
    },
    [router],
  )

  useEffect(() => {
    if (!user?.id) return
    apiClient<{ guilds: Array<{ id: string; name: string; tier: MembershipTier }> }>(`/api/control-panel/team?discordId=${user.id}`, {
      credentials: "include",
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    })
      .then((data) => setTeamServers(data.guilds))
      .catch(() => setTeamServers([]))
  }, [user?.id, authToken])

  const botGuildIdSet = useMemo(() => {
    const raw = overviewData?.bot?.raw
    const known = overviewData?.bot?.knownGuildIds
    const ids = new Set<string>()

    if (Array.isArray(known)) {
      known.forEach((id) => {
        if (id) ids.add(String(id))
      })
    }

    if (raw) {
      const candidateLists = [
        (Array.isArray(raw.guildIds) && raw.guildIds) || [],
        (Array.isArray(raw.guild_ids) && raw.guild_ids) || [],
        (Array.isArray(raw.guilds) && raw.guilds) || [],
        (Array.isArray(raw.servers) && raw.servers) || [],
      ]
      for (const list of candidateLists) {
        for (const entry of list as any[]) {
          if (typeof entry === "string" && entry) {
            ids.add(entry)
          } else if (typeof entry === "number") {
            ids.add(String(entry))
          } else if (entry && typeof entry === "object") {
            if ((entry as any).id) ids.add(String((entry as any).id))
            else if ((entry as any).guildId) ids.add(String((entry as any).guildId))
          }
        }
      }
    }
    return ids
  }, [overviewData?.bot?.raw, overviewData?.bot?.knownGuildIds])

  const guildsWithBot = useMemo(
    () =>
      adminGuilds.filter(
        (guild) => guild.hasBot || botGuildIdSet.has(String(guild.id)),
      ),
    [adminGuilds, botGuildIdSet],
  )
  const subscriptionTierByGuild = useMemo(() => {
    const map = new Map<string, MembershipTier>()
    subscriptions.forEach((sub) => {
      map.set(sub.discordServerId, sub.tier as MembershipTier)
    })
    // The plan belongs to the server, so it counts whoever pays for it.
    for (const [id, tier] of Object.entries(serverTiers)) map.set(id, higherTier(map.get(id) ?? "free", tier))
    return map
  }, [subscriptions, serverTiers])
  const selectedGuildTier: MembershipTier = selectedGuildId
    ? subscriptionTierByGuild.get(selectedGuildId) ?? "free"
    : "free"
  useEffect(() => {
    let active = true
    let socket: Socket | null = null

    const connect = async () => {
      try {
        await apiClient<any>("/api/init-socket")
        socket = io({ path: "/api/socket", auth: socketAuthCallback })
        if (!active) {
          socket.disconnect()
          return
        }
        setSettingsSocket(socket)
      } catch (error) {
        console.error("[VectoBeat] Failed to connect settings socket:", error)
      }
    }

    void connect()

    return () => {
      active = false
      if (socket) {
        socket.disconnect()
      }
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const checkAuth = async () => {
      try {
        // A fresh login brings only user_id; the session is the HttpOnly cookie (R6-3).
        const { userId: userIdFromUrl } = adoptLoginFromUrl()

        const storedToken = localStorage.getItem("discord_token") || undefined
        const storedUserId = localStorage.getItem("discord_user_id") || undefined
        const token = storedToken
        const userId = userIdFromUrl || storedUserId

        const sessionData = await apiClient<any>("/api/verify-session", {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
          credentials: "include",
        })

        if (!ensureTwoFactor(sessionData) || cancelled) {
          return
        }

        if (!sessionData?.authenticated) {
          throw new Error("unauthenticated")
        }
        setAuthToken(token || null)

        const resolvedUserId = sessionData.id || userId
        if (!resolvedUserId) {
          throw new Error("Missing user identifier")
        }

        if (token) {
          localStorage.setItem("discord_token", token)
        }
        localStorage.setItem("discord_user_id", resolvedUserId)

        setIsAuthorized(true)
        setAuthError(null)
        setUser({
          id: resolvedUserId,
          email: sessionData.email,
          phone: sessionData.phone,
          role: sessionData.role,
          discordUsername: sessionData.displayName || sessionData.username,
          avatar: sessionData.avatarUrl || sessionData.avatar,
          joinedDate: (() => {
            const raw = sessionData.createdAt || sessionData.lastSeen
            const parsed = raw ? new Date(raw) : new Date()
            return isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString()
          })(),
        })

        const guildsWithAdmin = Array.isArray(sessionData.guilds)
          ? sessionData.guilds.filter((guild: any) => guild.isAdmin)
          : []
        setAdminGuilds(guildsWithAdmin)

        void fetchOverviewData(resolvedUserId)
        // The panel opens with the right plan, not with locks that vanish a moment later.
        await fetchSubscriptionsForUser(resolvedUserId)
      } catch (error) {
        console.error("Auth check failed:", error)
        setAuthToken(null)
        localStorage.removeItem("discord_token")
        localStorage.removeItem("discord_user_id")
        if (!cancelled) {
          setIsAuthorized(false)
          setAuthError("Please sign in with Discord again to open the control panel.")
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    void checkAuth()

    return () => {
      cancelled = true
    }
  }, [ensureTwoFactor, fetchOverviewData, fetchSubscriptionsForUser])

  const handleLogout = () => {
    localStorage.removeItem("discord_token")
    localStorage.removeItem("discord_user_id")
    router.push("/")
  }
  const handleRenewalPayment = () => {
    router.push("/pricing?upgrade=renewal")
  }
  const overviewActivePlans = overviewData?.subscriptions?.activeCount ?? guildsWithBot.length
  const overviewMonthlyTotal = overviewData?.subscriptions?.totalMonthly ?? guildsWithBot.reduce((sum, guild) => {
    const sub = subscriptions.find((s) => s.discordServerId === guild.id)
    return sum + (sub?.pricePerMonth ?? 0)
  }, 0)
  const overviewNextRenewal =
    overviewData?.subscriptions?.nextRenewal ||
    guildsWithBot.reduce<string | null>((soonest, guild) => {
      const sub = subscriptions.find((s) => s.discordServerId === guild.id)
      if (!sub) return soonest
      if (!soonest) return sub.currentPeriodEnd
      return new Date(soonest) > new Date(sub.currentPeriodEnd) ? sub.currentPeriodEnd : soonest
    }, null)
  const nextRenewalDate = overviewNextRenewal ? new Date(overviewNextRenewal) : null
  const renewSoon = nextRenewalDate ? nextRenewalDate.getTime() - Date.now() < 3 * 24 * 60 * 60 * 1000 : false
  const showPayNowButton = Boolean(nextRenewalDate && renewSoon)
  const buildGuildInviteUrl = (guildId: string) => {
    if (!DISCORD_BOT_INVITE_URL.includes("client_id")) {
      return DISCORD_BOT_INVITE_URL
    }
    const separator = DISCORD_BOT_INVITE_URL.includes("?") ? "&" : "?"
    return `${DISCORD_BOT_INVITE_URL}${separator}guild_id=${encodeURIComponent(guildId)}&disable_guild_select=true`
  }

  const servers: PanelServer[] = [
    ...adminGuilds.map((guild) => ({
      id: String(guild.id),
      name: guild.name,
      icon: guild.icon ?? null,
      plan: plansKnown ? MEMBERSHIP_TIERS[subscriptionTierByGuild.get(guild.id) ?? "free"].name : null,
      hasBot: Boolean(guild.hasBot || botGuildIdSet.has(String(guild.id))),
    })),
    ...teamServers
      .filter((guild) => !adminGuilds.some((own) => String(own.id) === guild.id))
      .map((guild) => ({ id: guild.id, name: guild.name, plan: MEMBERSHIP_TIERS[guild.tier].name, hasBot: true, team: true })),
  ]
  const server = servers.find((entry) => entry.id === selectedGuildId && entry.hasBot) ?? null
  const teamOnly = Boolean(server?.team)
  const others = servers.filter((entry) => entry.hasBot && !entry.team && entry.id !== server?.id)
  const serverTier = teamOnly ? (teamServers.find((guild) => guild.id === server?.id)?.tier ?? "free") : selectedGuildTier
  const has = (needed: MembershipTier) => TIER_SEQUENCE.indexOf(serverTier) >= TIER_SEQUENCE.indexOf(needed)

  const groups: PanelGroup[] = [
    {
      label: "Music",
      items: [
        { id: "start", label: "Overview", Icon: LayoutDashboard },
        { id: "player", label: "Player", Icon: Disc3 },
        { id: "playlists", label: "Playlists", Icon: ListMusic },
        { id: "history", label: "History", Icon: History },
        { id: "schedule", label: "Schedule", Icon: CalendarClock },
        { id: "commands", label: "Commands", Icon: Terminal },
      ],
    },
    { label: "People", items: [{ id: "stats", label: "Statistics", Icon: BarChart3 }, { id: "share", label: "Share", Icon: Share2 }, { id: "dj", label: "Rights and DJs", Icon: Headphones }, ...(teamOnly ? [] : [{ id: "team", label: "Team", Icon: Users }])] },
    ...(teamOnly
      ? []
      : [
          {
            label: "Settings",
            items: [
              { id: "sound", label: "Sound and queue", Icon: SlidersHorizontal },
              { id: "look", label: "Name and look", Icon: Palette },
              { id: "automation", label: "Automation", Icon: Sparkles },
              { id: "connections", label: "Connections", Icon: Cable },
              // Only where the plan has it: there is one music server, so it is nothing to advertise.
              ...(has("enterprise") ? [{ id: "region", label: "Music server", Icon: Globe }] : []),
              { id: "plugins", label: "Plugins", Icon: Puzzle },
              { id: "move", label: "Moving in", Icon: PackageOpen },
              ...(others.length ? [{ id: "copy", label: "Use on other servers", Icon: Copy }] : []),
            ],
          },
          {
            label: "Data and safety",
            items: [
              { id: "data", label: "Data and events", Icon: Webhook },
              { id: "api", label: "API keys", Icon: KeyRound },
              { id: "security", label: "Security log", Icon: ShieldCheck },
            ],
          },
          { label: "Plan", items: [{ id: "plan", label: "Plan and billing", Icon: CreditCard }, { id: "care", label: "Personal help", Icon: LifeBuoy }] },
        ]),
    { label: text({ en: "Help", de: "Hilfe" }), items: [{ id: "help", label: text({ en: "Ask us", de: "Frag uns" }), Icon: MessageCircleQuestion }] },
    // The areas of the VectoBeat team, only for its roles. Each page checks the role again on the server.
    ...(isTeamRole(user?.role) ? [{ label: text({ en: "VectoBeat team", de: "VectoBeat-Team" }), items: AREA_GROUPS[0].areas.filter((area) => may(user?.role, area.id)).map(({ id, label, Icon }) => ({ id: `team:${id}`, label: text(label), Icon })) }] : []),
  ]
  const open = (id: string, server: string) => (id.startsWith("team:") ? router.push(areaPath(id.slice(5) as TeamArea)) : go(server, id))
  const known = groups.some((group) => group.items.some((item) => item.id === view))
  const shown = known ? view : "start"

  const pluginsOffered = usePluginsOffered()
  const menu = pluginsOffered ? groups : groups.map((group) => ({ ...group, items: group.items.filter((item) => item.id !== "plugins") }))

  if (loading) {
    return <Waiting label={text({ en: "Loading your account", de: "Dein Konto wird geladen" })} className="min-h-dvh" />
  }

  if (!isAuthorized) {
    return (
      <div>
        <Navigation />
        <main id={MAIN_CONTENT_ID}>
          <PageHeader
            object="lock"
            title={text({ en: "The Control Panel is behind this door.", de: "Hinter dieser Tür liegt das Control Panel." })}
            intro={authError ? <T>{authError}</T> : text({ en: "Sign in with Discord. You then see all servers you manage.", de: "Melde dich mit Discord an. Dann siehst du alle Server, die du verwaltest." })}
            actions={
              <a href={loginHref || "#"} className="btn btn-lg btn-flow">
                {text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}
              </a>
            }
          />
          <div className="wrap">
            <Shot name="panel-player" alt={text({ en: "Player in the Control Panel", de: "Player im Control Panel" })} className="w-full rounded-xl border border-border" />
          </div>
        </main>
        <Footer />
      </div>
    )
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
        {shown === "start" && <StartView key={server.id} server={server} onOpen={(id) => go(server.id, id)} />}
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
            onPay={handleRenewalPayment}
          />
        )}
        {shown === "help" && <HelpView key={server.id} guildId={server.id} server={server.name} owner={!teamOnly} />}
        {shown === "care" && <CareView key={server.id} guildId={server.id} server={server.name} email={user?.email} tier={serverTier} />}
      </PanelShell>
    </PanelRoom>
  )
}
