/** What the tests "domain-branding" share. */
import { NextRequest } from "next/server"
import type { MembershipTier } from "@/lib/memberships"
import { defaultServerFeatureSettings, type ServerFeatureSettings } from "@/lib/server-settings"

export const buildRequest = (url: string, init?: RequestInit) => new NextRequest(new Request(url, init))

// Mock dependencies
export const mockAccess = (ok: boolean, tier: MembershipTier = "free") => async () => 
  ok ? { ok: true as const, tier, subscription: {} as any, user: null } : { ok: false as const, status: 403, code: "guild_not_accessible" as const }

export const mockSettings = (settings: Partial<ServerFeatureSettings> = {}) => async () => ({ ...defaultServerFeatureSettings, ...settings })
export const mockSave = async (guildId: string, discordId: string, settings: Partial<ServerFeatureSettings>) => ({ ...defaultServerFeatureSettings, ...settings })
