export const dynamic = "force-dynamic"
export { generateMetadata } from "./metadata"

import Link from "next/link"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { PageHeader } from "@/components/site/page-header"
import { StatsControlPanel } from "@/components/stats-control-panel"
import { forVisitors, hasNumbers } from "@/components/stats/data"
import { getBotStatus } from "@/lib/bot-status"
import { getAnalyticsOverview, toPublicAnalytics } from "@/lib/metrics"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

/** Reads the metrics directly. Only what the page shows goes to the browser. */
const loadStats = async () => {
  try {
    const data = forVisitors(toPublicAnalytics(await getAnalyticsOverview()))
    if (!hasNumbers(data)) return null
    // Answered from the cache the overview has just filled.
    const online = Boolean(await getBotStatus().catch(() => null))
    return { data, online }
  } catch (error) {
    console.error("[VectoBeat] Failed to load the statistics:", error)
    return null
  }
}

export default async function StatsPage() {
  const [text, stats] = await Promise.all([getText(), loadStats()])
  return (
    <div>
      <Navigation />
      <main>
        {stats ? (
          <StatsControlPanel initialData={stats.data} initialOnline={stats.online} />
        ) : (
          <PageHeader
            object="server"
            title={text({ en: "The numbers, live", de: "Die Zahlen, live" })}
            intro={text({ en: "We cannot load the numbers at the moment, please try again in a few minutes.", de: "Wir können die Zahlen gerade nicht laden, versuch es in ein paar Minuten noch einmal." })}
            actions={<Link href={LINKS.status.href} className="btn btn-flow">{text({ en: "Is the bot running?", de: "Läuft der Bot?" })}</Link>}
          />
        )}
      </main>
      <Footer />
    </div>
  )
}
