"use client"

import { T } from "@/components/site/t"
import { useText, useTr } from "@/lib/ui-language"
import { useSupportAccount } from "./support-desk/use-support-account"
import { usePlanOf } from "./support-desk/use-plan-of"
import { useAttachments } from "./support-desk/use-attachments"
import { useTickets } from "./support-desk/use-tickets"
import { useNewTicket } from "./support-desk/use-new-ticket"
import { useReply } from "./support-desk/use-reply"
import { useConversation } from "./support-desk/use-conversation"
import { AskToSignIn } from "./support-desk/ask-to-sign-in"
import { NewTicketForm } from "./support-desk/new-ticket-form"
import { TicketColumn } from "./support-desk/ticket-column"
import { OpenTicket } from "./support-desk/open-ticket"

export function SupportDeskPanel() {
  const tr = useTr()
  const text = useText()
  const {
    sessionInfo, setHighestSubscription, ticketEmail, email, name, setTicketEmail,
    toolkitMacros, highestSubscription, hydrated, sessionChecked, loginUrl,
    sessionError, setEmail, toolkitStage, toolkitBadges,
  } = useSupportAccount()

  usePlanOf({ sessionInfo, setHighestSubscription })

  const {
    attachmentPreviews, replyAttachments, setReplyAttachments, setAttachmentPreviews,
    setAttachmentInputKey, attachmentInputKey, handleAttachmentChange, handleRemoveAttachment,
  } = useAttachments()

  const {
    setTickets, loadTickets, thread, selectedTicket, replyStatus, setThreadError,
    fetchThread, ticketsLoading, ticketError, tickets, selectedTicketId, expandedTickets,
    setExpandedTickets, setSelectedTicketId, threadLoading, threadError, setReplyStatus,
  } = useTickets({ sessionInfo, ticketEmail })

  const {
    handleSubmit, category, setCategory, priority, setPriority, subject, setSubject,
    message, setMessage, acceptedPolicies, setAcceptedPolicies, canSubmit, submitting,
    feedback, error,
  } = useNewTicket({ sessionInfo, email, name, setTickets, ticketEmail, setTicketEmail, loadTickets })

  const {
    handleReplySubmit, selectedMacroId, setSelectedMacroId, applyMacro, replyMessage,
    setReplyMessage, currentTicketStatus, canReply, replying, scanInProgress,
    hasBlockedAttachment,
  } = useReply({
    thread, selectedTicket, attachmentPreviews, replyAttachments, replyStatus,
    toolkitMacros, sessionInfo, setThreadError, setReplyAttachments, setAttachmentPreviews,
    setAttachmentInputKey, fetchThread, loadTickets,
  })

  const conversation = useConversation(thread, highestSubscription)

  const formatRoleLabel = (role?: string | null) => {
    if (!role) return "Support"
    const normalized = role.trim().toLowerCase()
    if (normalized === "admin") return "Admin"
    if (normalized === "operator") return "Operator"
    if (normalized === "member" || normalized === "user") return "Customer"
    return normalized.charAt(0).toUpperCase() + normalized.slice(1)
  }

  if (!hydrated || !sessionChecked) {
    return (
      <div className="rounded-lg border border-border/50 bg-card p-8 text-center text-foreground/70">
        <T>Loading support desk...</T>
      </div>
    )
  }

  if (!sessionInfo) {
    return (
      <AskToSignIn loginUrl={loginUrl} />
    )
  }

  return (
    <div className="grid gap-8 lg:grid-cols-2">
      <NewTicketForm
        {...{
          handleSubmit, sessionError, name, sessionInfo, email, setEmail, setTicketEmail,
          category, setCategory, priority, setPriority, subject, setSubject, message,
          setMessage, acceptedPolicies, setAcceptedPolicies, canSubmit, submitting,
          feedback, error,
        }}
      />

      <div className="rounded-lg border border-border/50 bg-card p-6 space-y-6">
        <div>
          <h2 className="text-2xl font-bold"><T>Track existing tickets</T></h2>
          <p className="text-sm text-foreground/60">
            <T>Select a ticket to review the full conversation, add attachments, and reply directly to our support team.</T>
          </p>
        </div>
        <div className="grid gap-5 lg:grid-cols-[260px,1fr]">
          <TicketColumn
            {...{
              ticketEmail, loadTickets, ticketsLoading, ticketError, tickets, selectedTicketId,
              expandedTickets, setExpandedTickets, setSelectedTicketId,
            }}
          />

          <OpenTicket
            {...{
              selectedTicket, threadLoading, threadError, fetchThread, replyStatus, thread,
              conversation, formatRoleLabel, handleReplySubmit, toolkitMacros, toolkitStage,
              selectedMacroId, setSelectedMacroId, applyMacro, toolkitBadges, replyMessage,
              setReplyMessage, attachmentInputKey, handleAttachmentChange, setReplyStatus,
              currentTicketStatus, canReply, replying, attachmentPreviews, handleRemoveAttachment,
              scanInProgress, hasBlockedAttachment,
            }}
          />
        </div>
      </div>
    </div>
  )
}
