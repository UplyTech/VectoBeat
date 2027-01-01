/** A new ticket. */
import { type Dispatch, type SetStateAction, useMemo, useState } from "react"
import { apiClient } from "@/lib/api-client"
import type { Ticket } from "./types"
import { getAuthToken } from "./files"

export const useNewTicket = ({ sessionInfo, email, name, setTickets, ticketEmail, setTicketEmail, loadTickets }: {
  sessionInfo: { name: string; email: string | null; discordId: string; } | null
  email: string
  name: string
  setTickets: Dispatch<SetStateAction<Ticket[]>>
  ticketEmail: string
  setTicketEmail: Dispatch<SetStateAction<string>>
  loadTickets: (options?: { silent?: boolean; }) => Promise<void>
}) => {
  const [subject, setSubject] = useState("")
  const [category, setCategory] = useState("")
  const [priority, setPriority] = useState("")
  const [message, setMessage] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [acceptedPolicies, setAcceptedPolicies] = useState(false)

  const canSubmit = useMemo(
    () => !!sessionInfo && !!email && !!message && !!category && !!priority && acceptedPolicies,
    [sessionInfo, email, message, category, priority, acceptedPolicies],
  )

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!canSubmit || submitting || !sessionInfo) return
    setSubmitting(true)
    setFeedback(null)
    setError(null)
    try {
      const response = await apiClient<any>("/api/support-tickets", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${getAuthToken()}`,
        },
        body: JSON.stringify({ name, email, subject, category, priority, message, discordId: sessionInfo.discordId }),
      })
      
      const newTicket = response?.ticket
      if (newTicket) {
        setTickets(prev => [newTicket, ...prev])
      }

      setFeedback("Thank you! Your ticket has been received. We'll respond via email.")
      setMessage("")
      setSubject("")
      if (!ticketEmail && email) {
        setTicketEmail(email)
      }
      
      // Delay refresh slightly to ensure database consistency
      setTimeout(() => {
        void loadTickets({ silent: true })
      }, 800)
      setTimeout(() => setFeedback(null), 5000)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unexpected error")
    } finally {
      setSubmitting(false)
    }
  }

  return {
    handleSubmit, category, setCategory, priority, setPriority, subject, setSubject,
    message, setMessage, acceptedPolicies, setAcceptedPolicies, canSubmit, submitting,
    feedback, error,
  }
}
