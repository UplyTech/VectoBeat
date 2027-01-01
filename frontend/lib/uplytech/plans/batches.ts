/** Questions that come at the same time share one request. */
import { UplytechError } from "../client"
import type { UplytechConfig } from "../config"
import type { CentralPlan } from "./types"

const AT_ONCE = 100

type Batches = { readConfig: () => UplytechConfig | null; ask: (ids: string[], config: UplytechConfig) => Promise<Map<string, CentralPlan>>; collectMs: number }

/** Questions that come at the same time share one request. */
export const inBatches = ({ readConfig, ask, collectMs }: Batches) => {
  let waiting = new Map<string, Array<{ done: (_plan: CentralPlan) => void; failed: (_error: unknown) => void }>>()
  const running = new Map<string, Promise<CentralPlan>>()
  const send = async () => {
    const batch = waiting
    waiting = new Map()
    const config = readConfig()
    const ids = [...batch.keys()]
    for (let start = 0; start < ids.length; start += AT_ONCE) {
      const part = ids.slice(start, start + AT_ONCE)
      try {
        if (!config?.plans) throw new UplytechError("off")
        const plans = await ask(part, config)
        for (const id of part) batch.get(id)!.forEach(({ done }) => done(plans.get(id)!))
      } catch (error) {
        for (const id of part) batch.get(id)!.forEach(({ failed }) => failed(error))
      }
    }
  }
  const load = (id: string) => {
    const known = running.get(id)
    if (known) return known
    const work = new Promise<CentralPlan>((done, failed) => {
      if (!waiting.size) setTimeout(() => void send(), collectMs)
      waiting.set(id, [...(waiting.get(id) ?? []), { done, failed }])
    }).finally(() => running.delete(id))
    running.set(id, work)
    return work
  }
  return load
}
