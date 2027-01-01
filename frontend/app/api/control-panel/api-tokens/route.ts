import { getServerSettings, updateServerSettings, recordApiTokenEvent } from "@/lib/db"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"
import type { RouteDeps } from "./_parts/tools"
import { readTokens } from "./_parts/read"
import { createToken } from "./_parts/create"
import { deleteToken } from "./_parts/remove"
import { patchToken } from "./_parts/patch"

export const createApiTokenHandlers = (deps: RouteDeps = {}) => {
  const verifyAccess = deps.verifyAccess ?? verifyControlPanelGuildAccess
  const fetchSettings = deps.fetchSettings ?? getServerSettings
  const saveSettings = deps.saveSettings ?? updateServerSettings
  const recordEvent = deps.recordEvent ?? recordApiTokenEvent
  const tools = { verifyAccess, fetchSettings, saveSettings, recordEvent }

  const getHandler = readTokens(tools)
  const postHandler = createToken(tools)
  const deleteHandler = deleteToken(tools)
  const patchHandler = patchToken(tools)

  return { GET: getHandler, POST: postHandler, DELETE: deleteHandler, PATCH: patchHandler }
}

const defaultHandlers = createApiTokenHandlers()
export const GET = defaultHandlers.GET
export const POST = defaultHandlers.POST
export const DELETE = defaultHandlers.DELETE
export const PATCH = defaultHandlers.PATCH
