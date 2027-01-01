/** Shows a ticket. */
import { NextRequest, NextResponse } from "next/server"
import { getContactMessageThread, getUserSubscriptions, type SubscriptionSummary, type SerializedContactMessageThread } from "@/lib/db"
import { normalizeTierId } from "@/lib/memberships"
import { authenticate, ownsTicket } from "./access"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id: ticketId } = await params
  if (!ticketId) {
    return NextResponse.json({ error: "Ticket ID required" }, { status: 400 })
  }

  const caller = await authenticate(request)
  if (!caller) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const ticket = await getContactMessageThread(ticketId)
  if (!ticket || (!caller.isStaff && !(await ownsTicket(caller.discordId, caller.user, ticket.email, ticket.messages)))) {
    return NextResponse.json({ error: "Ticket not found" }, { status: 404 })
  }

  let subscription: { tier: string; serverName: string | null } | null = null
  const memberMessage = ticket.messages?.find(
    (msg: SerializedContactMessageThread) => msg.role === "member" && msg.authorId,
  )
  const requesterId = memberMessage?.authorId || null
  if (requesterId) {
    try {
      const subs = await getUserSubscriptions(requesterId)
      const activeStatuses = new Set(["active", "trialing", "pending"])
      const tierOrder = ["free", "starter", "pro", "enterprise"]
      let best = "free"
      let bestServer: string | null = null
      for (const sub of subs as SubscriptionSummary[]) {
        if (!activeStatuses.has((sub.status || "").toLowerCase())) continue
        const tier = normalizeTierId(sub.tier)
        const currentIdx = tierOrder.indexOf(best)
        const nextIdx = tierOrder.indexOf(tier)
        if (nextIdx > currentIdx) {
          best = tier
          bestServer = sub.name || sub.discordServerId || null
        }
      }
      subscription = { tier: best, serverName: bestServer }
    } catch (error) {
      console.error("[VectoBeat] Failed to resolve ticket subscription:", error)
    }
  }

  return NextResponse.json({ ...ticket, subscription })
}
