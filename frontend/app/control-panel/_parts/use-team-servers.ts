/** Servers somebody helps with. */
import { useState, useEffect } from "react"
import type { MembershipTier } from "@/lib/memberships"
import { apiClient } from "@/lib/api-client"

export const useTeamServers = (user: any, authToken: string | null) => {
  const [teamServers, setTeamServers] = useState<Array<{ id: string; name: string; tier: MembershipTier }>>([])

  useEffect(() => {
    if (!user?.id) return
    apiClient<{ guilds: Array<{ id: string; name: string; tier: MembershipTier }> }>(`/api/control-panel/team?discordId=${user.id}`, {
      credentials: "include",
      headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
    })
      .then((data) => setTeamServers(data.guilds))
      .catch(() => setTeamServers([]))
  }, [user?.id, authToken])

  return teamServers
}
