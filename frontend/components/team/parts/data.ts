/** Loads and changes. */
import { useCallback, useEffect, useRef, useState } from "react"
import { useUndo } from "@/components/panel/undo"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import { useProblem } from "./problems"

/** Loads from a team route, again whenever the question changes. The last answer stays visible meanwhile. */
export function useTeamData<R>(path: string, query: Record<string, string | number | undefined> = {}) {
  const ask = usePanelRequest()
  const problem = useProblem()
  const [data, setData] = useState<R | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [busy, setBusy] = useState(true)
  const latest = useRef(0)
  const key = JSON.stringify(query)
  const reload = useCallback(async () => {
    const mine = ++latest.current
    setBusy(true)
    try {
      const answer = await ask<R>(path, { data: JSON.parse(key) })
      if (mine !== latest.current) return
      setData(answer)
      setFailed(null)
    } catch (error) {
      if (mine === latest.current) setFailed(problem(error))
    } finally {
      if (mine === latest.current) setBusy(false)
    }
  }, [ask, path, key, problem])
  useEffect(() => void reload(), [reload])
  return { data, setData, failed, busy, reload }
}

/** Sends a change, says that it worked or why not. Returns the answer, or null when it failed. */
export function useTeamAction() {
  const ask = usePanelRequest()
  const problem = useProblem()
  const { say, complain } = useUndo()
  const [busy, setBusy] = useState(false)
  const run = useCallback(
    async <R,>(path: string, method: "POST" | "PATCH" | "DELETE", data: Record<string, unknown>, done?: string): Promise<R | null> => {
      setBusy(true)
      try {
        const answer = await ask<R>(path, { method, data })
        if (done) say(done)
        return answer
      } catch (error) {
        complain(problem(error))
        return null
      } finally {
        setBusy(false)
      }
    },
    [ask, complain, problem, say],
  )
  return { run, busy }
}
