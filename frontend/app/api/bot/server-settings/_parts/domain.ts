/** The own domain. */
import type { ServerFeatureSettings } from "@/lib/server-settings"
import { sanitizeDomain } from "./inputs"

const DOMAIN_STATUS_VALUES = new Set(["unconfigured", "pending_dns", "pending_tls", "verified", "failed"])
const TLS_STATUS_VALUES = new Set(["pending", "active", "failed"])

/** The own domain with its DNS and certificate state. */
export const applyDomain = (safe: ServerFeatureSettings, incoming: ServerFeatureSettings) => {
  const domain = sanitizeDomain((incoming as any)?.customDomain)
  safe.customDomain = domain
  safe.customDomainStatus =
    domain && DOMAIN_STATUS_VALUES.has((incoming as any)?.customDomainStatus)
      ? ((incoming as any).customDomainStatus as ServerFeatureSettings["customDomainStatus"])
      : domain
        ? "pending_dns"
        : "unconfigured"
  safe.customDomainDnsRecord =
    typeof (incoming as any)?.customDomainDnsRecord === "string"
      ? (incoming as any).customDomainDnsRecord.slice(0, 200)
      : ""
  safe.customDomainVerifiedAt =
    typeof (incoming as any)?.customDomainVerifiedAt === "string" ? (incoming as any).customDomainVerifiedAt : null
  safe.customDomainTlsStatus =
    TLS_STATUS_VALUES.has((incoming as any)?.customDomainTlsStatus) && domain
      ? ((incoming as any).customDomainTlsStatus as ServerFeatureSettings["customDomainTlsStatus"])
      : "pending"
  if (!domain) {
    safe.customDomainVerifiedAt = null
    safe.customDomainTlsStatus = "pending"
  }
}
