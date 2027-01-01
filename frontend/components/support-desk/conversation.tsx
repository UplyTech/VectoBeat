"use client"

/** The messages of a ticket. */
import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import type { TicketMessage } from "@/lib/types/support"
import type { TicketConversationEntry } from "./types"
import { Message } from "./message"

export const Conversation = ({ conversation, formatRoleLabel }: {
  conversation: TicketConversationEntry[]
  formatRoleLabel: (role?: string | null) => string
}) => {
  const tr = useTr()

  return (
    <div tabIndex={0} role="log" aria-label={tr("Conversation")} className="flex-1 space-y-3 overflow-y-auto pr-1 max-h-[360px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {conversation.map((entry) => {
        const isMember = entry.role === "member" || entry.role === "user"
        const label = entry.authorName || (isMember ? "You" : "VectoBeat Support")
        const attachments = Array.isArray(entry.attachments)
          ? (entry.attachments as NonNullable<TicketMessage["attachments"]>)
          : []
        const alignmentClass = isMember ? "justify-end pr-2" : "justify-start pl-2"
        const bubbleOffset = isMember ? "ml-16" : "mr-16"
        const tierLabel = (entry.subscriptionTier || entry.subscription || entry.plan || entry.tier || "").trim() || "free"
        return (
          <Message key={entry.id} {...{ entry, alignmentClass, isMember, bubbleOffset, label, formatRoleLabel, tierLabel, attachments }} />
        )
      })}
      {!conversation.length && (
        <p className="text-sm text-foreground/60"><T>No replies have been added to this ticket yet.</T></p>
      )}
    </div>
  )
}
