/** All servers and the one that is open. */
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { TIER_SEQUENCE } from "@/lib/server-settings"
import type { PanelServer } from "@/components/panel/server-switch"

export const serverList = ({ adminGuilds, plansKnown, subscriptionTierByGuild, botGuildIdSet, teamServers, selectedGuildId, selectedGuildTier }: {
  adminGuilds: any[]
  plansKnown: boolean
  subscriptionTierByGuild: Map<string, "free" | "starter" | "pro" | "enterprise">
  botGuildIdSet: Set<string>
  teamServers: { id: string; name: string; tier: MembershipTier; }[]
  selectedGuildId: string | null
  selectedGuildTier: "free" | "starter" | "pro" | "enterprise"
}) => {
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

  return { teamOnly, has, others, server, servers, serverTier }
}
