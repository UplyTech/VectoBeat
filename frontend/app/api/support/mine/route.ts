import { type NextRequest } from "next/server"
import { answer } from "@/lib/community/core"
import { requireUser } from "@/lib/route-guards"
import { myTickets } from "@/lib/support/customer"

/** Own conversations with the support, from the chat and from Discord. */
export async function GET(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  return answer(async () => ({ tickets: await myTickets(guard.discordId) }))
}
