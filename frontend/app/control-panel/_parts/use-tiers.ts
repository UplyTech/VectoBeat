/** Which server has which plan. */
import { useMemo } from "react"
import { higherTier, type MembershipTier } from "@/lib/memberships"
import type { Subscription } from "./subscription"

export const useTiers = ({ overviewData, adminGuilds, subscriptions, serverTiers, selectedGuildId }: {
  overviewData: any
  adminGuilds: any[]
  subscriptions: Subscription[]
  serverTiers: Record<string, "free" | "starter" | "pro" | "enterprise">
  selectedGuildId: string | null
}) => {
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

  return { guildsWithBot, subscriptionTierByGuild, botGuildIdSet, selectedGuildTier }
}
