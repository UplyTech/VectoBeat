"use client"

/** Writes an answer. */
import { useTr } from "@/lib/ui-language"
import type { Dispatch, SetStateAction, ChangeEvent } from "react"
import type { AttachmentPreview } from "./types"
import { MacroBar } from "./macro-bar"
import { ReplyTools } from "./reply-tools"
import { ChosenFiles } from "./chosen-files"

export const ReplyForm = ({
  handleReplySubmit, toolkitMacros, toolkitStage, selectedMacroId, setSelectedMacroId,
  applyMacro, toolkitBadges, replyMessage, setReplyMessage, attachmentInputKey, handleAttachmentChange,
  replyStatus, setReplyStatus, currentTicketStatus, canReply, replying, attachmentPreviews,
  handleRemoveAttachment, scanInProgress, hasBlockedAttachment,
}: {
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
  replyStatus: string
  setReplyStatus: Dispatch<SetStateAction<string>>
  currentTicketStatus: string
  canReply: boolean
  replying: boolean
  attachmentPreviews: AttachmentPreview[]
  handleRemoveAttachment: (id: string) => void
  scanInProgress: boolean
  hasBlockedAttachment: boolean
}) => {
  const tr = useTr()

  return (
    <form onSubmit={handleReplySubmit} className="border-t border-border/40 pt-4 space-y-3">
      {toolkitMacros.length > 0 && (
        <MacroBar {...{ toolkitStage, selectedMacroId, setSelectedMacroId, toolkitMacros, applyMacro, toolkitBadges }} />
      )}
      <textarea aria-label={tr("Send an update or share additional details")}
        value={replyMessage}
        onChange={(event) => setReplyMessage(event.target.value)}
        placeholder={tr("Send an update or share additional details")}
        className="w-full rounded-lg border border-border/60 bg-card px-3 py-2 text-sm min-h-[100px]" />
      <ReplyTools
        {...{
          attachmentInputKey, handleAttachmentChange, replyStatus, setReplyStatus,
          currentTicketStatus, canReply, replying,
        }} />
      {attachmentPreviews.length > 0 && (
        <ChosenFiles {...{ attachmentPreviews, handleRemoveAttachment, scanInProgress, hasBlockedAttachment }} />
      )}
    </form>
  )
}
