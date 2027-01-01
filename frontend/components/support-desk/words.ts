/** Names, colours and dates in the support desk. */

export const CATEGORY_OPTIONS = ["General", "Billing", "Incident", "Feature Request", "Partner"]
export const PRIORITY_OPTIONS = ["normal", "high", "urgent"]

// Members get only what the API allows them: open, resolved, closed, or the
// current status unchanged (e.g. "waiting" stays selectable as is).

export const statusBadgeClass = (status: string) => {
  switch (status) {
    case "waiting":
      return "bg-amber-500/10 text-amber-400"
    case "accepted":
      return "bg-green-500/10 text-green-400"
    case "declined":
      return "bg-red-500/10 text-destructive"
    case "open":
      return "bg-amber-500/10 text-amber-400"
    case "resolved":
      return "bg-green-500/10 text-green-400"
    case "closed":
      return "bg-red-500/10 text-destructive"
    case "archived":
      return "bg-foreground/10 text-foreground/60"
    default:
      return "bg-primary/20 text-primary"
  }
}

export const formatDate = (value?: string | null) => {
  if (!value) return "Unknown"
  try {
    return new Date(value).toLocaleString()
  } catch {
    return value
  }
}

export const formatFileSize = (size?: number) => {
  if (!size || Number.isNaN(size)) return ""
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(1)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

const TIER_ORDER = ["free", "starter", "pro", "enterprise"]

export const highestTier = (tiers: string[]) => {
  let best = "free"
  tiers.forEach((tier) => {
    const idx = TIER_ORDER.indexOf(tier.toLowerCase())
    if (idx > TIER_ORDER.indexOf(best)) {
      best = tier.toLowerCase()
    }
  })
  return best
}
