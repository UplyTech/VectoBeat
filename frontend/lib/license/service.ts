/** Checks the licence at the start and then every hour (docs/licence.md). */
import { alarm } from "@/lib/team/alarm"
import { logError } from "@/lib/utils/error-handling"
import { check, createClient, keyOf, type Extra } from "./checking"
import { currentStanding, setStanding } from "./current"
import type { Standing } from "./decision"
import { isPublicWebsite, type Env } from "./identity"
import { publicKeys } from "./keys"

const EVERY_MS = 60 * 60_000
/** Without a licence it asks more often, so that a new one counts soon. */
const WAITING_MS = 5 * 60_000

const tell = async (now: Standing) => {
  if (now.public) console.log("[VectoBeat] This website has a valid licence.")
  else console.warn(`[VectoBeat] Local mode (${now.reason}): the website only answers in the own network. Public operation needs a licence, see docs/licence.md.`)
  if (now.worry === "not_checked") await alarm("licence-unchecked")
  else if (now.worry) await alarm("licence-refused")
}

export const look = async (env: Env = process.env, version = process.env.NEXT_PUBLIC_APP_VERSION ?? "0.0.0", extra: Extra = {}) => {
  const before = currentStanding()
  const now = await check(createClient(env, version, extra), keyOf(env), Object.keys(publicKeys(env)).length > 0)
  setStanding(now)
  if (now.public !== before?.public || now.worry !== before?.worry) await tell(now)
  return now
}

/** Waits for the first check, so that no page is shown before it. In the own network nobody needs a licence. */
export const startLicence = async (env: Env = process.env) => {
  if (!isPublicWebsite(env)) return setStanding({ public: false, reason: "own_network", worry: null })
  const again = () => {
    const timer = setTimeout(() => void look(env).catch((error) => logError("[VectoBeat] Checking the licence failed:", error)).then(again), currentStanding()?.public ? EVERY_MS : WAITING_MS)
    timer.unref?.()
  }
  await look(env).catch((error) => {
    logError("[VectoBeat] Checking the licence failed:", error)
    setStanding(currentStanding() ?? { public: false, reason: "check_failed", worry: "locked" })
  })
  again()
}
