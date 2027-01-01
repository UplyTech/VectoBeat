/** Changes the state and tells the person. */
import { NextRequest } from "next/server"
import { getContactMessageThread, getUserRole, updateContactMessage, getContactMessageById, setUserRole } from "@/lib/db"
import { recipientLanguage } from "@/lib/email-language"
import { sendTicketEventEmail } from "@/lib/email-notifications"
import { isTeamRole } from "@/lib/team/roles"

type StatusChange = {
  ticketId: string
  ticket: NonNullable<Awaited<ReturnType<typeof getContactMessageById>>>
  statusUpdate: string
  isStaff: boolean
  isPartnerTicket: boolean
  discordId: string
  request: NextRequest
}

export const applyStatus = async ({ ticketId, ticket, statusUpdate, isStaff, isPartnerTicket, discordId, request }: StatusChange) => {
  await updateContactMessage(ticketId, { status: statusUpdate })
  // Partner role only when staff really moves the ticket to "accepted",
  // not when an already accepted ticket is saved again.
  if (isStaff && isPartnerTicket && statusUpdate === "accepted" && ticket.status !== "accepted") {
    try {
      const fullTicket = await getContactMessageThread(ticketId)
      const requester = fullTicket?.messages?.find((msg: any) => msg.role === "member" && msg.authorId)?.authorId
      // Somebody of the team keeps the team role.
      if (requester && !isTeamRole(await getUserRole(requester))) {
        await setUserRole(requester, "partner")
      }
    } catch (error) {
      console.error("[VectoBeat] Failed to assign partner role:", error)
    }
  }
  if (ticket.email && statusUpdate !== ticket.status) {
    void sendTicketEventEmail({
      to: ticket.email,
      customerName: ticket.name,
      ticketId: ticket.id,
      subject: ticket.subject,
      status: statusUpdate,
      event: "status",
      // Members change only their own tickets, so their request tells the language.
      language: await recipientLanguage(isStaff ? { email: ticket.email } : { discordId, request }),
    })
  }
}
