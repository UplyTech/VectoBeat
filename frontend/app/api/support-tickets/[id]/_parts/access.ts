/** Who may see a ticket. */
import { NextRequest } from "next/server"
import { getUserRole, getUserContact, type SerializedContactMessageThread } from "@/lib/db"
import { verifyRequestForUser } from "@/lib/auth"
import { may } from "@/lib/team/roles"

// Who may answer tickets sees and answers every ticket (lib/team/roles.ts); everyone else only their own.

type VerifiedUser = Awaited<ReturnType<typeof verifyRequestForUser>>["user"]

export const authenticate = async (request: NextRequest) => {
  const discordId = request.nextUrl.searchParams.get("discordId")?.trim() || ""
  if (!discordId) return null
  const auth = await verifyRequestForUser(request, discordId)
  if (!auth.valid) return null
  const role = await getUserRole(discordId)
  return { discordId, role, isStaff: may(role, "tickets", "change"), user: auth.user }
}

export const ownsTicket = async (
  discordId: string,
  user: VerifiedUser,
  ticketEmail: string | null | undefined,
  messages: SerializedContactMessageThread[] | null | undefined,
) => {
  if (messages?.some((msg) => msg.role === "member" && msg.authorId === discordId)) return true
  const email = ticketEmail?.trim().toLowerCase()
  if (!email) return false
  const contact = await getUserContact(discordId)
  const own = [contact.email, user?.email].map((value) => value?.trim().toLowerCase()).filter(Boolean)
  return own.includes(email)
}
