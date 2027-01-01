import { verifyRequestForUser } from "@/lib/auth"
import { getGuildSubscriptionTier, recordConciergeRequest, getConciergeUsage, getServerSettings, getUserSubscriptions } from "@/lib/db"
import { sendNotificationEmail } from "@/lib/mailer"
import type { RouteDeps } from "./_parts/tools"
import { readUsage } from "./_parts/usage"
import { askConcierge } from "./_parts/ask"

export const createConciergeHandlers = (deps: RouteDeps = {}) => {
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const fetchUserSubscriptions = deps.fetchUserSubscriptions ?? getUserSubscriptions
  const fetchGuildTier = deps.fetchGuildTier ?? getGuildSubscriptionTier
  const fetchUsage = deps.fetchUsage ?? getConciergeUsage
  const saveRequest = deps.saveRequest ?? recordConciergeRequest
  const fetchSettings = deps.fetchSettings ?? getServerSettings
  const notify = deps.notify ?? sendNotificationEmail
  const tools = { verifyUser, fetchUserSubscriptions, fetchGuildTier, fetchUsage, saveRequest, fetchSettings, notify }

  const getHandler = readUsage(tools)
  const postHandler = askConcierge(tools)

  return { GET: getHandler, POST: postHandler }
}

const defaultHandlers = createConciergeHandlers()
export const GET = defaultHandlers.GET
export const POST = defaultHandlers.POST
