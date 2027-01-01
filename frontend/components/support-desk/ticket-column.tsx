"use client"

/** Own tickets. */
import { T } from "@/components/site/t"
import type { Dispatch, SetStateAction } from "react"
import type { Ticket } from "./types"
import { TicketCard } from "./ticket-card"

export const TicketColumn = ({
  ticketEmail, loadTickets, ticketsLoading, ticketError, tickets, selectedTicketId,
  expandedTickets, setExpandedTickets, setSelectedTicketId,
}: {
  ticketEmail: string
  loadTickets: (options?: { silent?: boolean }) => Promise<void>
  ticketsLoading: boolean
  ticketError: string | null
  tickets: Ticket[]
  selectedTicketId: string | null
  expandedTickets: Record<string, boolean>
  setExpandedTickets: Dispatch<SetStateAction<Record<string, boolean>>>
  setSelectedTicketId: Dispatch<SetStateAction<string | null>>
}) => (
  <div className="space-y-4">
    <div className="rounded-lg border border-border/60 bg-card px-3 py-3 text-sm text-left">
      <p className="text-foreground/60"><T>Tickets linked to</T></p>
      <p className="font-semibold text-foreground break-all"><T>{ticketEmail || "No email available"}</T></p>
    </div>
    <button
      type="button"
      onClick={() => loadTickets()}
      className="btn btn-sm btn-line w-full"
    >
      <T>{ticketsLoading ? "Loading..." : "Refresh tickets"}</T>
    </button>
    {ticketError && <p role="alert" className="text-sm text-destructive"><T>{ticketError}</T></p>}
    <div className="space-y-3 max-h-[420px] overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {ticketsLoading && !tickets.length && <p className="text-sm text-foreground/60"><T>Loading tickets...</T></p>}
      {!ticketsLoading && !tickets.length && (
        <p className="text-sm text-foreground/60"><T>No tickets found for this email yet.</T></p>
      )}
      {tickets.map((ticket) => {
        const isSelected = selectedTicketId === ticket.id
        const isExpanded = expandedTickets[ticket.id]
        return (
          <TicketCard key={ticket.id} ticket={ticket} isSelected={isSelected} setExpandedTickets={setExpandedTickets} isExpanded={isExpanded} setSelectedTicketId={setSelectedTicketId} />
        )
      })}
    </div>
  </div>
)
