/**
 * Ticket statuses, shared by the Support Desk UI and the ticket API so both
 * agree on what a member may set.
 */
export const TICKET_STATUS_OPTIONS = [
  { value: "waiting", label: "Waiting" },
  { value: "accepted", label: "Accepted" },
  { value: "declined", label: "Declined" },
  { value: "open", label: "Open" },
  { value: "resolved", label: "Resolved" },
  { value: "closed", label: "Closed" },
  { value: "archived", label: "Archived" },
] as const

const KNOWN_STATUSES: ReadonlySet<string> = new Set(TICKET_STATUS_OPTIONS.map((option) => option.value))

// Accepting or declining (which can grant the partner role) and archiving are staff only.
export const MEMBER_TICKET_STATUSES: ReadonlySet<string> = new Set(["open", "resolved", "closed"])

/** A known status stays as it is; anything else is shown as "open". */
export const normalizeTicketStatus = (status: string | null | undefined) =>
  status && KNOWN_STATUSES.has(status) ? status : "open"

/** What a member may pick: open, resolved, closed, or the current status unchanged. */
export const memberTicketStatusOptions = (currentStatus: string | null | undefined) => {
  const current = normalizeTicketStatus(currentStatus)
  return TICKET_STATUS_OPTIONS.filter((option) => MEMBER_TICKET_STATUSES.has(option.value) || option.value === current)
}

/** The server rule: members may set open/resolved/closed or keep the current status. */
export const memberMaySetTicketStatus = (next: string, currentStatus: string | null | undefined) =>
  next === currentStatus || MEMBER_TICKET_STATUSES.has(next)
