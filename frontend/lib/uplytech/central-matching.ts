/** Finds the entry for an address. */
import { CENTRAL_ROUTES } from "./central-routes"

/**
 * The way in for UplyTech: /api/central/v1. Every address stands in CENTRAL_ROUTES with the right
 * it needs, everything else does not exist. The work is done by the code of the team area, and
 * the log of the team names "UplyTech" together with the ID of the person over there.
 * Described in docs/central-api.openapi.json.
 */
export const BASE = "/api/central/v1"

const FORMS: Record<string, RegExp> = { guildId: /^\d{5,20}$/, accountId: /^\d{5,20}$/, ticketId: /^[\w-]{1,64}$/ }

/** The parts of an address, or null when it does not fit. */
const matchPath = (pattern: string, path: string): Record<string, string> | null => {
  const wanted = pattern.split("/")
  const given = path.split("/")
  if (wanted.length !== given.length) return null
  const params: Record<string, string> = {}
  for (const [index, part] of wanted.entries()) {
    const name = /^\{(\w+)\}$/.exec(part)?.[1]
    if (!name) {
      if (part !== given[index]) return null
    } else if (!FORMS[name].test(given[index])) return null
    else params[name] = given[index]
  }
  return params
}

export const findRoute = (path: string) => CENTRAL_ROUTES.flatMap((route) => {
  const params = matchPath(route.path, path)
  return params ? [{ route, params }] : []
})
