/** The messages in one row. */
import { useMemo } from "react"
import type { TicketDetail } from "@/lib/types/support"
import type { TicketConversationEntry } from "./types"

export const useConversation = (thread: TicketDetail | null, highestSubscription: string) => {
  const conversation: TicketConversationEntry[] = useMemo(() => {
    if (!thread) return []
    const initial: TicketConversationEntry = {
      id: `${thread.id}-origin`,
      ticketId: thread.id,
      authorId: null,
      authorName: thread.name || "You",
      role: "member",
      body: thread.message,
      attachments: [],
      createdAt: thread.createdAt,
      subscriptionTier: highestSubscription,
    }
    return [initial, ...(thread.messages ?? []).map((msg) => ({ ...msg, subscriptionTier: msg.role === "member" ? highestSubscription : msg.subscriptionTier }))]
  }, [highestSubscription, thread])

  return conversation
}
