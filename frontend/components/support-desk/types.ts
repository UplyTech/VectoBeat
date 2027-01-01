/** What the support desk works with. */
import type { TicketMessage } from "@/lib/types/support"

export type Ticket = {
  id: string
  subject: string | null
  status: string
  message: string
  response: string | null
  createdAt: string
  updatedAt: string
}

export type AttachmentPreview = {
  id: string
  name: string
  size: number
  type: string
  url: string
  status: "scanning" | "ready" | "blocked"
  error?: string
  textContent?: string | null
  warnings?: string[]
}

export type ScanResult = {
  allowed: boolean
  severity: "clean" | "warning" | "blocked"
  reason?: string
  warnings?: string[]
  mime: string
  extension: string
  sha256: string
  textPreview?: string | null
}

export type SubscriptionSummary = {
  tier: string
  status?: string
}

export type TicketConversationEntry = TicketMessage & {
  subscription?: string | null
  subscriptionTier?: string | null
  tier?: string | null
  plan?: string | null
}
