"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { apiClient } from "@/lib/api-client"
import { useText } from "@/lib/ui-language"

type State = "loading" | "online" | "offline"

/** One line that says whether the bot is running. Links to the status page. */
export function BotStatus() {
  const text = useText()
  const [state, setState] = useState<State>("loading")
  const [latency, setLatency] = useState<number | null>(null)

  useEffect(() => {
    let alive = true
    apiClient<any>("/api/status-summary")
      .then((data) => {
        if (!alive) return
        setState(data?.online ? "online" : "offline")
        setLatency(typeof data?.latencyMs === "number" ? Math.round(data.latencyMs) : null)
      })
      .catch(() => alive && setState("offline"))
    return () => {
      alive = false
    }
  }, [])

  const label = {
    loading: text({ en: "Checking the bot …", de: "Bot wird geprüft …" }),
    online: text({ en: "Bot is online", de: "Bot ist online" }),
    offline: text({ en: "No answer from the bot", de: "Keine Antwort vom Bot" }),
  }[state]

  return (
    <Link href="/status" className="inline-flex min-h-10 items-center gap-2.5 text-[15px] font-medium text-foreground/80 hover:text-foreground">
      <span className={`size-2.5 rounded-full ${state === "online" ? "bg-emerald-400" : state === "offline" ? "bg-red-400" : "bg-foreground/40"}`} />
      {label}
      {state === "online" && latency !== null && <span className="text-foreground/55">{latency} ms</span>}
    </Link>
  )
}
