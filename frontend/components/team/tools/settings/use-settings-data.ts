/** Loads the settings and forgets them after ten minutes. */
import { useCallback, useEffect, useRef, useState } from "react"
import type { SettingArea } from "@/lib/settings/catalog"
import type { Probe } from "@/lib/settings/probes"
import type { SettingsAnswer } from "@/lib/settings/service"
import { isGate, PATH, type Gate, type View, type Page } from "./words"

export const useSettingsData = ({ ask, problem, complain }: {
  ask: <R>(path: string, { method, data }?: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; data?: Record<string, unknown>; }) => Promise<R>
  problem: (error: unknown) => string
  complain: (message: string) => void
}) => {
  const [data, setData] = useState<SettingsAnswer | null>(null)
  const [gate, setGate] = useState<Gate | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [view, setView] = useState<View>("values")
  const [area, setArea] = useState<SettingArea>("mail")
  const [q, setQ] = useState("")
  const [reviewing, setReviewing] = useState(false)
  const [results, setResults] = useState<{ area: SettingArea; list: Probe[] } | null>(null)
  const review = useRef<HTMLElement>(null)

  /** One request. A code that is missing or has run out leads back to the question for it. */
  const send = useCallback(async <R,>(path: string, method: "GET" | "POST" | "PATCH" | "DELETE", fields: Record<string, unknown> = {}): Promise<R | null> => {
    setBusy(true)
    try {
      return await ask<R>(path, { method, data: fields })
    } catch (error) {
      const code = error instanceof Error ? error.message : ""
      if (isGate(code)) {
        setGate(code)
        setData(null)
      } else if (method === "GET") setFailed(problem(error))
      else complain(problem(error))
      return null
    } finally {
      setBusy(false)
    }
  }, [ask, complain, problem])
  const act = useCallback(<R,>(action: string, fields: Record<string, unknown>) => send<R>(`${PATH}/${action}`, "POST", fields), [send])
  const load = useCallback(async () => {
    setFailed(null)
    const answer = await send<SettingsAnswer>(PATH, "GET")
    if (!answer) return
    setGate(null)
    setData(answer)
  }, [send])
  useEffect(() => void load(), [load])

  const page = data && "version" in data ? (data as Page) : null
  const until = page?.until
  // The values leave the screen together with the ten minutes.
  useEffect(() => {
    if (!until) return
    const timer = window.setTimeout(() => {
      setGate("two_factor_code")
      setData(null)
    }, Math.max(0, new Date(until).getTime() - Date.now()))
    return () => window.clearTimeout(timer)
  }, [until])

  return {
    reviewing, review, gate, busy, act, load, send, setData, setReviewing, page,
    setResults, area, q, setGate, data, failed, view, setView, setQ, setArea,
    results,
  }
}
