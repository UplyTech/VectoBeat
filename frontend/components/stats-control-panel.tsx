"use client"

import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { PageHeader } from "@/components/site/page-header"
import { useMounted } from "@/components/stats/chart"
import { StatsOverview } from "@/components/stats/overview"
import type { AnalyticsOverview } from "@/lib/metrics"
import { useLocale, useText } from "@/lib/ui-language"

const HOUR = 3_600_000

/** Public numbers, measured once an hour. A page that stays open fetches the next ones by itself. */
export function StatsControlPanel({ data, online, measuredAt }: { data: AnalyticsOverview; online: boolean; measuredAt: number }) {
  const text = useText()
  const locale = useLocale()
  const router = useRouter()
  const mounted = useMounted()

  useEffect(() => {
    const timer = window.setTimeout(() => router.refresh(), Math.max(60_000, measuredAt + HOUR + 30_000 - Date.now()))
    return () => window.clearTimeout(timer)
  }, [measuredAt, router])

  const time = mounted ? new Date(measuredAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) : null

  return (
    <>
      <PageHeader
          scene="sound" form="split"
          title={text({ en: "The numbers", de: "Die Zahlen" })}
        intro={text({ en: "How many servers use VectoBeat, how fast it answers and what happens on this website. Straight from the running bot, nothing is rounded up.", de: "Wie viele Server VectoBeat nutzen, wie schnell es antwortet und was auf dieser Website passiert. Direkt vom laufenden Bot, nichts ist aufgerundet." })}
      >
        <p className="mt-6 min-h-6 text-foreground/70">{time && text({ en: `Measured at ${time}, again every hour`, de: `Gemessen um ${time}, jede Stunde neu` })}</p>
      </PageHeader>
      <StatsOverview data={data} online={online} />
    </>
  )
}
