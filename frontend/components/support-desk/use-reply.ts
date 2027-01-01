/** An answer in a ticket. */
import { type Dispatch, type SetStateAction, useCallback, useMemo, useState } from "react"
import type { TicketDetail } from "@/lib/types/support"
import { apiClient } from "@/lib/api-client"
import { memberMaySetTicketStatus, normalizeTicketStatus } from "@/lib/ticket-status"
import type { Ticket, AttachmentPreview } from "./types"
import { getAuthToken } from "./files"

export const useReply = ({
  thread, selectedTicket, attachmentPreviews, replyAttachments, replyStatus, toolkitMacros,
  sessionInfo, setThreadError, setReplyAttachments, setAttachmentPreviews, setAttachmentInputKey,
  fetchThread, loadTickets,
}: {
  thread: TicketDetail | null
  selectedTicket: Ticket | null
  attachmentPreviews: AttachmentPreview[]
  replyAttachments: { id: string; file: File; }[]
  replyStatus: string
  toolkitMacros: { id: string; label: string; body: string; }[]
  sessionInfo: { name: string; email: string | null; discordId: string; } | null
  setThreadError: Dispatch<SetStateAction<string | null>>
  setReplyAttachments: Dispatch<SetStateAction<{ id: string; file: File; }[]>>
  setAttachmentPreviews: Dispatch<SetStateAction<AttachmentPreview[]>>
  setAttachmentInputKey: Dispatch<SetStateAction<number>>
  fetchThread: (ticketId: string) => Promise<void>
  loadTickets: (options?: { silent?: boolean; }) => Promise<void>
}) => {
  const [replyMessage, setReplyMessage] = useState("")
  const [replying, setReplying] = useState(false)
  const [selectedMacroId, setSelectedMacroId] = useState("")
  const trimmedReplyMessage = replyMessage.trim()
  const currentTicketStatus = useMemo(() => {
    return normalizeTicketStatus(thread?.status || selectedTicket?.status)
  }, [selectedTicket?.status, thread?.status])
  const scanInProgress = attachmentPreviews.some((preview) => preview.status === "scanning")
  const hasBlockedAttachment = attachmentPreviews.some((preview) => preview.status === "blocked")
  const hasReadyAttachments = replyAttachments.length > 0
  const statusChanged = replyStatus !== currentTicketStatus
  const hasMessage = trimmedReplyMessage.length > 0

  const canReply =
    !!selectedTicket && !replying && !scanInProgress && !hasBlockedAttachment && (hasMessage || hasReadyAttachments || statusChanged)

  const applyMacro = useCallback(() => {
    const macro = toolkitMacros.find((entry) => entry.id === selectedMacroId)
    if (!macro) return
    setReplyMessage((prev) => {
      if (!prev.trim()) return macro.body
      return `${prev}\n\n${macro.body}`
    })
  }, [selectedMacroId, toolkitMacros])

  const handleReplySubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!selectedTicket || !sessionInfo || scanInProgress || hasBlockedAttachment) return
    if (!hasMessage && !hasReadyAttachments && !statusChanged) return
    setReplying(true)
    setThreadError(null)
    try {
      const params = new URLSearchParams({ discordId: sessionInfo.discordId })
      const formData = new FormData()
      formData.set("message", trimmedReplyMessage)
      formData.set("authorName", sessionInfo.name)
      const normalizedStatus = memberMaySetTicketStatus(replyStatus, currentTicketStatus) ? replyStatus : currentTicketStatus
      formData.set("status", normalizedStatus)
      replyAttachments.forEach(({ file }, index) => {
        formData.append(`attachment_${index}`, file)
      })

      await apiClient<any>(`/api/support-tickets/${selectedTicket.id}?${params.toString()}`, {
        method: "POST",
        body: formData,
        headers: {
          Authorization: `Bearer ${getAuthToken()}`,
        },
        credentials: "include",
      })
      setReplyMessage("")
      setReplyAttachments([])
      setAttachmentPreviews((prev) => {
        prev.forEach((preview) => URL.revokeObjectURL(preview.url))
        return []
      })
      setAttachmentInputKey((value) => value + 1)
      await fetchThread(selectedTicket.id)
      await loadTickets({ silent: true })
    } catch (err) {
      setThreadError(err instanceof Error ? err.message : "Unable to send reply")
    } finally {
      setReplying(false)
    }
  }

  return {
    handleReplySubmit, selectedMacroId, setSelectedMacroId, applyMacro, replyMessage,
    setReplyMessage, currentTicketStatus, canReply, replying, scanInProgress,
    hasBlockedAttachment,
  }
}
