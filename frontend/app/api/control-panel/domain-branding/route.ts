import { resolveCname } from "node:dns/promises"
import { NextResponse, type NextRequest } from "next/server"
import { getServerSettings, updateServerSettings } from "@/lib/db"
import { getPlanCapabilities } from "@/lib/plan-capabilities"
import type { MembershipTier } from "@/lib/memberships"
import { defaultServerFeatureSettings, type ServerFeatureSettings } from "@/lib/server-settings"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"

const DOMAIN_TARGET =
  process.env.BRANDING_CNAME_TARGET || process.env.NEXT_PUBLIC_BRANDING_CNAME_TARGET || "cname.vectobeat.uplytech.de"

export const sanitizeDomain = (value?: string | null) => {
  if (typeof value !== "string") return ""

  let input = value.trim().toLowerCase()
  if (!input) return ""

  if (input.startsWith("http://")) {
    input = input.slice(7)
  } else if (input.startsWith("https://")) {
    input = input.slice(8)
  }

  const slashIndex = input.indexOf("/")
  if (slashIndex !== -1) {
    input = input.slice(0, slashIndex)
  }

  if (!/^[a-z0-9.-]+$/.test(input)) {
    return ""
  }

  return input.slice(0, 150)
}

export const sanitizeUrl = (value?: string | null) => {
  if (!value) return ""
  const trimmed = value.trim()
  if (!trimmed) return ""
  const prefixed = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
  try {
    const url = new URL(prefixed)
    return url.toString().slice(0, 500)
  } catch {
    return ""
  }
}

export const sanitizeEmail = (value?: string | null) => {
  if (typeof value !== "string") return ""

  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 120) return ""

  const at = trimmed.indexOf("@")
  if (at <= 0 || at !== trimmed.lastIndexOf("@")) return ""

  const local = trimmed.slice(0, at)
  const domain = trimmed.slice(at + 1)

  if (!local || !domain) return ""
  if (!domain.includes(".")) return ""
  if (domain.startsWith(".") || domain.endsWith(".")) return ""

  for (const char of local) {
    if (!/[a-z0-9._+-]/i.test(char)) return ""
  }
  for (const char of domain) {
    if (!/[a-z0-9.-]/i.test(char)) return ""
  }

  return trimmed
}

const ensureAccess = (tier: MembershipTier) => getPlanCapabilities(tier).features.apiTokens

type RouteDeps = {
  verifyAccess?: typeof verifyControlPanelGuildAccess
  fetchSettings?: typeof getServerSettings
  saveSettings?: typeof updateServerSettings
  /** Names a CNAME entry points to. */
  lookup?: (_domain: string) => Promise<string[]>
}

export const createDomainBrandingHandlers = (deps: RouteDeps = {}) => {
  const verifyAccess = deps.verifyAccess ?? verifyControlPanelGuildAccess
  const fetchSettings = deps.fetchSettings ?? getServerSettings
  const saveSettings = deps.saveSettings ?? updateServerSettings
  const lookup = deps.lookup ?? resolveCname

  const POST = async (request: NextRequest) => {
    const body = await request.json().catch(() => null)
    const guildId = typeof body?.guildId === "string" ? body.guildId.trim() : ""
    const discordId = typeof body?.discordId === "string" ? body.discordId.trim() : ""
    const action = typeof body?.action === "string" ? body.action : "save"
    if (!guildId || !discordId) {
      return NextResponse.json({ error: "invalid_payload" }, { status: 400 })
    }

    const access = await verifyAccess(request, discordId, guildId)
    if (!access.ok) {
      return NextResponse.json({ error: access.code }, { status: access.status })
    }

    if (!ensureAccess(access.tier)) {
      return NextResponse.json({ error: "plan_required" }, { status: 403 })
    }

    const current = (await fetchSettings(guildId)) as ServerFeatureSettings
    const updates: Partial<ServerFeatureSettings> = {}

    if (action === "save") {
      const domain = sanitizeDomain(body?.customDomain)
      const assetPackUrl = sanitizeUrl(body?.assetPackUrl)
      const mailFromAddress = sanitizeEmail(body?.mailFromAddress)
      const embedAccentColor =
        typeof body?.embedAccentColor === "string" && body.embedAccentColor.trim()
          ? body.embedAccentColor.trim()
          : ""
      const embedLogoUrl = sanitizeUrl(body?.embedLogoUrl)
      const embedCtaLabel =
        typeof body?.embedCtaLabel === "string" ? body.embedCtaLabel.trim().slice(0, 80) : ""
      const embedCtaUrl = sanitizeUrl(body?.embedCtaUrl)
      updates.customDomain = domain
      updates.assetPackUrl = assetPackUrl
      updates.mailFromAddress = mailFromAddress
      updates.embedAccentColor = embedAccentColor
      updates.embedLogoUrl = embedLogoUrl
      updates.embedCtaLabel = embedCtaLabel
      updates.embedCtaUrl = embedCtaUrl
      // The same domain stays confirmed when only the picture or the address of the sender changes.
      if (domain !== (current.customDomain || "")) {
        updates.customDomainDnsRecord = domain ? DOMAIN_TARGET : ""
        updates.customDomainStatus = domain ? "pending_dns" : "unconfigured"
        updates.customDomainTlsStatus = "pending"
        updates.customDomainVerifiedAt = null
      }
    } else if (action === "mark_active") {
      if (!(current.customDomain || "").trim()) {
        return NextResponse.json({ error: "domain_required" }, { status: 400 })
      }
      const targets = await lookup(current.customDomain).catch(() => [])
      if (!targets.some((name) => name.toLowerCase().replace(/\.$/, "") === DOMAIN_TARGET)) {
        return NextResponse.json({ error: "entry_missing" }, { status: 409 })
      }
      updates.customDomainStatus = "verified"
      updates.customDomainTlsStatus = "active"
      updates.customDomainVerifiedAt = new Date().toISOString()
    } else if (action === "reset") {
      updates.customDomain = ""
      updates.customDomainStatus = "unconfigured"
      updates.customDomainDnsRecord = ""
      updates.customDomainTlsStatus = "pending"
      updates.customDomainVerifiedAt = null
      updates.assetPackUrl = ""
      updates.mailFromAddress = ""
    } else {
      return NextResponse.json({ error: "unsupported_action" }, { status: 400 })
    }

    const merged = await saveSettings(guildId, discordId, {
      ...current,
      ...updates,
    })

    return NextResponse.json({ settings: merged ?? defaultServerFeatureSettings })
  }

  return { POST }
}

export const { POST } = createDomainBrandingHandlers()
