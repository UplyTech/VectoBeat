import { logError } from "../utils/error-handling"
import { refreshCompany } from "./company"
import { uplytech } from "./config"
import { sendEvents } from "./events"
import { endGrants } from "./grants"

const EVERY_MS = 60_000
const COMPANY_EVERY = 5

/** Once a minute: ends plans that are over, also without a connection, and sends events. Every five minutes: company data. */
export const startUplytech = () => {
  let round = 0
  let running = false
  const tick = async () => {
    if (running) return
    running = true
    try {
      const work = [endGrants()] as Array<Promise<unknown>>
      if (uplytech()) {
        work.push(sendEvents())
        if (round % COMPANY_EVERY === 0) work.push(refreshCompany())
      }
      round += 1
      for (const result of await Promise.allSettled(work)) if (result.status === "rejected") logError("[VectoBeat] Work for the connection to UplyTech failed:", result.reason)
    } finally {
      running = false
    }
  }
  void tick()
  const timer = setInterval(() => void tick(), EVERY_MS)
  timer.unref?.()
  return () => clearInterval(timer)
}
