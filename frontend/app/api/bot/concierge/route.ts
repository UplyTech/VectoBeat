import { expandSecrets } from "@/lib/api-auth"
import { getConciergeUsage, recordConciergeRequest, resolveConciergeRequest, getGuildSubscriptionTier } from "@/lib/db"
import { getApiKeySecrets } from "@/lib/api-keys"
import { SECRET_TYPES, type RouteDeps } from "./_parts/tools"
import { readUsage } from "./_parts/usage"
import { answerBot } from "./_parts/answer"

export const createBotConciergeHandlers = (deps: RouteDeps = {}) => {
  const resolveSecrets = async () =>
    deps.secret ? expandSecrets(deps.secret) : await getApiKeySecrets(SECRET_TYPES, { includeEnv: true })
  const fetchUsage = deps.fetchUsage ?? getConciergeUsage
  const saveRequest = deps.saveRequest ?? recordConciergeRequest
  const markResolved = deps.markResolved ?? resolveConciergeRequest
  const fetchTier = deps.fetchTier ?? getGuildSubscriptionTier
  const tools = { resolveSecrets, fetchUsage, saveRequest, markResolved, fetchTier }

  const getHandler = readUsage(tools)
  const postHandler = answerBot(tools)

  return { GET: getHandler, POST: postHandler }
}

const defaultHandlers = createBotConciergeHandlers()
export const GET = defaultHandlers.GET
export const POST = defaultHandlers.POST
