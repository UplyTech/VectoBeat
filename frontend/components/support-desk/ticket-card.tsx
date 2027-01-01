"use client"

/** One ticket in the list. */
import { T } from "@/components/site/t"
import type { Dispatch, SetStateAction } from "react"
import type { Ticket } from "./types"
import { formatDate, statusBadgeClass } from "./words"

export const TicketCard = ({ ticket, isSelected, setExpandedTickets, isExpanded, setSelectedTicketId }: {
  ticket: Ticket
  isSelected: boolean
  setExpandedTickets: Dispatch<SetStateAction<Record<string, boolean>>>
  isExpanded: boolean
  setSelectedTicketId: Dispatch<SetStateAction<string | null>>
}) => (
  <div
    className={`rounded-lg border transition-colors ${isSelected ? "border-primary/60 bg-primary/5" : "border-border/50 bg-background/60"}`}
  >
    <button
      type="button"
      onClick={() => setExpandedTickets((prev) => ({
        ...prev,
        [ticket.id]: !prev[ticket.id],
      }))}
      aria-expanded={Boolean(isExpanded)}
      className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-semibold text-foreground"
    >
      <span><T>{ticket.subject || "Support Ticket"}</T></span>
      <span
        className={`transition-transform ${isExpanded ? "rotate-180" : ""}`}
        aria-hidden="true"
      >
        ▾
      </span>
    </button>
    {isExpanded && (
      <div className="space-y-3 border-t border-border/40 px-4 py-3 text-sm text-foreground/70">
        <div className="flex items-center justify-between text-foreground/60">
          <span>{formatDate(ticket.updatedAt)}</span>
          <span className={`px-2 py-0.5 rounded-full font-semibold ${statusBadgeClass(ticket.status)}`}>
            {ticket.status}
          </span>
        </div>
        <p className="text-foreground/80 whitespace-pre-line text-sm">{ticket.message}</p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (isSelected) {
                setSelectedTicketId(null)
              } else {
                setSelectedTicketId(ticket.id)
                setExpandedTickets((prev) => ({ ...prev, [ticket.id]: true }))
              }
            } }
            className="btn btn-sm btn-line flex-1"
          >
            <T>{isSelected ? "Close thread view" : "Open thread view"}</T>
          </button>
          <button
            type="button"
            onClick={() => setExpandedTickets((prev) => ({
              ...prev,
              [ticket.id]: false,
            }))}
            className="btn btn-sm btn-line"
          >
            <T>Collapse</T>
          </button>
        </div>
      </div>
    )}
  </div>
)
