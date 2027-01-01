/** Tickets of a person and the one that is open. */
import { useCallback, useEffect, useMemo, useState } from "react"
import type { TicketDetail } from "@/lib/types/support"
import { apiClient } from "@/lib/api-client"
import { normalizeTicketStatus } from "@/lib/ticket-status"
import type { Ticket } from "./types"
import { getAuthToken } from "./files"

export const useTickets = ({ sessionInfo, ticketEmail }: {
  sessionInfo: { name: string; email: string | null; discordId: string; } | null
  ticketEmail: string
}) => {
  const [tickets, setTickets] = useState<Ticket[]>([])
  const [ticketsLoading, setTicketsLoading] = useState(false)
  const [ticketError, setTicketError] = useState<string | null>(null)
  const [expandedTickets, setExpandedTickets] = useState<Record<string, boolean>>({})
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null)
  const [thread, setThread] = useState<TicketDetail | null>(null)
  const [threadLoading, setThreadLoading] = useState(false)
  const [threadError, setThreadError] = useState<string | null>(null)
  const [replyStatus, setReplyStatus] = useState("open")
  const selectedTicket = useMemo(
    () => (selectedTicketId ? tickets.find((ticket) => ticket.id === selectedTicketId) ?? null : null),
    [selectedTicketId, tickets],
  )

  const loadTickets = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!sessionInfo) {
        setTicketError("Please sign in to view your tickets.")
        return
      }
      if (!ticketEmail) {
        setTicketError("No email available. Please update your Discord account with a reachable email.")
        return
      }
      const silent = options?.silent ?? false
      setTicketError(null)
      if (!silent) {
        setTicketsLoading(true)
      }
      try {
        const params = new URLSearchParams({
          discordId: sessionInfo.discordId,
          email: ticketEmail,
        })
        const payload = await apiClient<any>(`/api/support-tickets?${params.toString()}`, {
          cache: "no-store",
          headers: {
            Authorization: `Bearer ${getAuthToken()}`,
          },
        })
        setTickets(Array.isArray(payload?.tickets) ? payload.tickets : [])
      } catch (err) {
        setTicketError(err instanceof Error ? err.message : "Unable to load tickets")
      } finally {
        if (!silent) {
          setTicketsLoading(false)
        }
      }
    },
    [sessionInfo, ticketEmail],
  )

  const fetchThread = useCallback(
    async (ticketId: string) => {
      if (!sessionInfo) return
      setThreadLoading(true)
      setThreadError(null)
      try {
        const params = new URLSearchParams({ discordId: sessionInfo.discordId })
        const payload = await apiClient<any>(`/api/support-tickets/${ticketId}?${params.toString()}`, {
          headers: {
            Authorization: `Bearer ${getAuthToken()}`,
          },
          credentials: "include",
        })
        setThread(payload as TicketDetail)
        if (payload?.status) {
          setReplyStatus(normalizeTicketStatus(payload.status))
        }
      } catch (err) {
        setThread(null)
        setThreadError(err instanceof Error ? err.message : "Unable to load ticket thread")
      } finally {
        setThreadLoading(false)
      }
    },
    [sessionInfo],
  )

  useEffect(() => {
    if (sessionInfo && ticketEmail) {
      void loadTickets({ silent: true })
    }
  }, [loadTickets, sessionInfo, ticketEmail])

  useEffect(() => {
    if (!tickets.length) {
      setSelectedTicketId(null)
      setThread(null)
      return
    }
    setSelectedTicketId((current) => {
      if (current && tickets.some((ticket) => ticket.id === current)) {
        return current
      }
      return null
    })
  }, [tickets])

  useEffect(() => {
    if (selectedTicketId && sessionInfo) {
      void fetchThread(selectedTicketId)
    } else {
      setThread(null)
    }
  }, [selectedTicketId, sessionInfo, fetchThread])

  useEffect(() => {
    const statusSource = thread?.status || selectedTicket?.status
    if (!statusSource) return
    const normalized = normalizeTicketStatus(statusSource)
    setReplyStatus((current) => (current === normalized ? current : normalized))
  }, [selectedTicket?.status, thread?.status])

  return {
    setTickets, loadTickets, thread, selectedTicket, replyStatus, setThreadError,
    fetchThread, ticketsLoading, ticketError, tickets, selectedTicketId, expandedTickets,
    setExpandedTickets, setSelectedTicketId, threadLoading, threadError, setReplyStatus,
  }
}
