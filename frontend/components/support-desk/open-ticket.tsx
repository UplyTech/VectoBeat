"use client"

/** The open ticket. */
import { T } from "@/components/site/t"
import type { Dispatch, SetStateAction, ChangeEvent } from "react"
import type { TicketDetail } from "@/lib/types/support"
import type { Ticket, TicketConversationEntry, AttachmentPreview } from "./types"
import { formatDate, statusBadgeClass } from "./words"
import { Conversation } from "./conversation"
import { ReplyForm } from "./reply-form"

export const OpenTicket = ({
  selectedTicket, threadLoading, threadError, fetchThread, replyStatus, thread, conversation,
  formatRoleLabel, handleReplySubmit, toolkitMacros, toolkitStage, selectedMacroId,
  setSelectedMacroId, applyMacro, toolkitBadges, replyMessage, setReplyMessage, attachmentInputKey,
  handleAttachmentChange, setReplyStatus, currentTicketStatus, canReply, replying, attachmentPreviews,
  handleRemoveAttachment, scanInProgress, hasBlockedAttachment,
}: {
  selectedTicket: Ticket | null
  threadLoading: boolean
  threadError: string | null
  fetchThread: (ticketId: string) => Promise<void>
  replyStatus: string
  thread: TicketDetail | null
  conversation: TicketConversationEntry[]
  formatRoleLabel: (role?: string | null) => string
  handleReplySubmit: (event: React.FormEvent) => Promise<void>
  toolkitMacros: { id: string; label: string; body: string }[]
  toolkitStage: "alpha" | "beta" | null
  selectedMacroId: string
  setSelectedMacroId: Dispatch<SetStateAction<string>>
  applyMacro: () => void
  toolkitBadges: { id: string; label: string; description?: string }[]
  replyMessage: string
  setReplyMessage: Dispatch<SetStateAction<string>>
  attachmentInputKey: number
  handleAttachmentChange: (event: ChangeEvent<HTMLInputElement>) => Promise<void>
  setReplyStatus: Dispatch<SetStateAction<string>>
  currentTicketStatus: string
  canReply: boolean
  replying: boolean
  attachmentPreviews: AttachmentPreview[]
  handleRemoveAttachment: (id: string) => void
  scanInProgress: boolean
  hasBlockedAttachment: boolean
}) => (
  <div className="rounded-lg border border-border/50 bg-card p-5 flex flex-col gap-4 min-h-[360px]">
    {!selectedTicket ? (
      <div className="flex flex-1 items-center justify-center text-center text-sm text-foreground/60">
        <T>Select a ticket from the list to view the conversation.</T>
      </div>
    ) : threadLoading ? (
      <div className="flex flex-1 items-center justify-center text-sm text-foreground/60"><T>Loading thread…</T></div>
    ) : threadError ? (
      <div className="flex flex-col gap-3 text-center text-sm text-destructive">
        <p><T>{threadError}</T></p>
        <button
          type="button"
          onClick={() => fetchThread(selectedTicket.id)}
          className="mx-auto border border-destructive/40 px-4 py-1 text-destructive hover:bg-destructive/10 rounded-lg"
        >
          <T>Retry</T>
        </button>
      </div>
    ) : (
      <>
        <div className="border-b border-border/40 pb-4 space-y-2">
          <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-lg font-semibold"><T>{selectedTicket.subject || "Support Ticket"}</T></p>
              <p className="text-sm text-foreground/60"><T>Opened {formatDate(selectedTicket.createdAt)}</T></p>
            </div>
            <span className={`px-3 py-1 text-sm font-semibold rounded-full ${statusBadgeClass(replyStatus)}`}>
              <T>{replyStatus}</T>
            </span>
          </div>
          <p className="text-sm text-foreground/60">
            <T>Last updated {formatDate(thread?.updatedAt ?? selectedTicket.updatedAt)}</T>
          </p>
        </div>

        <Conversation conversation={conversation} formatRoleLabel={formatRoleLabel} />

        <ReplyForm
          {...{
            handleReplySubmit, toolkitMacros, toolkitStage, selectedMacroId, setSelectedMacroId,
            applyMacro, toolkitBadges, replyMessage, setReplyMessage, attachmentInputKey,
            handleAttachmentChange, replyStatus, setReplyStatus, currentTicketStatus,
            canReply, replying, attachmentPreviews, handleRemoveAttachment, scanInProgress,
            hasBlockedAttachment,
          }} />
      </>
    )}
  </div>
)
