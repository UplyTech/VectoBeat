"use client"

import { useEffect, useState } from "react"
import { io, type Socket } from "socket.io-client"
import { PageHeader } from "@/components/site/page-header"
import { useMounted } from "@/components/stats/chart"
import { forVisitors, readBot } from "@/components/stats/data"
import { StatsOverview } from "@/components/stats/overview"
import type { AnalyticsOverview, CombinedMetrics } from "@/lib/metrics"
import { apiClient } from "@/lib/api-client"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** The bot is sampled at least every 30 seconds while somebody looks at this page. */
const SILENT_AFTER = 10 * 60_000

/** Public numbers, kept fresh: over the socket, or every 30 seconds if that fails. */
export function StatsControlPanel({ initialData, initialOnline }: { initialData: AnalyticsOverview; initialOnline: boolean }) {
  const text = useText()
  const locale = useLocale()
  const mounted = useMounted()
  const [data, setData] = useState(initialData)
  const [online, setOnline] = useState(initialOnline)
  const [live, setLive] = useState(false)

  useEffect(() => {
    let active = true
    let socket: Socket | null = null
    let pollTimer: ReturnType<typeof setInterval> | null = null

    const show = (next: AnalyticsOverview) => {
      if (!active) return
      const { measuredAt } = readBot(next)
      setData(forVisitors(next))
      setOnline(measuredAt !== null && new Date(next.updatedAt).getTime() - measuredAt < SILENT_AFTER)
    }

    const fetchLatest = async () => {
      try {
        const payload = await apiClient<AnalyticsOverview>("/api/metrics?scope=analytics", { cache: "no-store" })
        if (payload) show(payload)
      } catch (error) {
        console.error("[VectoBeat] Analytics polling failed:", error)
      }
    }

    const startPolling = () => {
      if (!active) return
      setLive(false)
      if (pollTimer) return
      void fetchLatest()
      pollTimer = setInterval(fetchLatest, 30_000)
    }

    const stopPolling = () => {
      if (pollTimer) clearInterval(pollTimer)
      pollTimer = null
    }

    const connect = async () => {
      try {
        await apiClient<unknown>("/api/init-socket")
        if (!active) return
        socket = io({ path: "/api/socket", transports: ["websocket"] })
        socket.on("connect", () => {
          if (!active) return
          setLive(true)
          stopPolling()
        })
        socket.on("connect_error", startPolling)
        socket.on("disconnect", startPolling)
        socket.on("stats:update", (payload: CombinedMetrics) => {
          if (payload?.analytics) show(payload.analytics)
        })
      } catch (error) {
        console.error("[VectoBeat] Failed to initialize analytics socket:", error)
        startPolling()
      }
    }

    void connect()

    return () => {
      active = false
      socket?.disconnect()
      stopPolling()
    }
  }, [])

  const time = mounted ? new Date(data.updatedAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) : null

  return (
    <>
      <PageHeader
        object="server"
        title={text({ en: "The numbers, live", de: "Die Zahlen, live" })}
        intro={text({ en: "How many servers use VectoBeat, how fast it answers and what happens on this website. Straight from the running bot, nothing is rounded up.", de: "Wie viele Server VectoBeat nutzen, wie schnell es antwortet und was auf dieser Website passiert. Direkt vom laufenden Bot, nichts ist aufgerundet." })}
      >
        <p className="mt-6 flex min-h-6 items-center gap-2.5 text-foreground/70">
          {time && (
            <>
              <span className={cn("size-2.5 shrink-0 rounded-full", live ? "bg-emerald-400" : "bg-foreground/40")} />
              {live ? text({ en: `Live, last updated at ${time}`, de: `Live, zuletzt aktualisiert um ${time}` }) : text({ en: `Updated every 30 seconds, last at ${time}`, de: `Alle 30 Sekunden aktualisiert, zuletzt um ${time}` })}
            </>
          )}
        </p>
      </PageHeader>
      <StatsOverview data={data} online={online} />
    </>
  )
}
