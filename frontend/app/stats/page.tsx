export const dynamic = "force-dynamic"
export { generateMetadata } from "./metadata"

import Link from "next/link"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { PageHeader } from "@/components/site/page-header"
import { StatsControlPanel } from "@/components/stats-control-panel"
import { hasNumbers } from "@/components/stats/data"
import { LINKS } from "@/lib/site-links"
import { getSiteNumbers } from "@/lib/site-numbers"
import { getText } from "@/lib/ui-language-server"

export default async function StatsPage() {
  const [text, numbers] = await Promise.all([getText(), getSiteNumbers()])
  return (
    <div>
      <Navigation />
      <main>
        {numbers && hasNumbers(numbers.stats) ? (
          <StatsControlPanel data={numbers.stats} online={numbers.online} measuredAt={numbers.measuredAt} />
        ) : (
          <PageHeader
          scene="sound" form="split"
          title={text({ en: "The numbers", de: "Die Zahlen" })}
            intro={text({ en: "We cannot load the numbers at the moment, please try again in a few minutes.", de: "Wir können die Zahlen gerade nicht laden, versuch es in ein paar Minuten noch einmal." })}
            actions={<Link href={LINKS.status.href} className="btn btn-flow">{text({ en: "Is the bot running?", de: "Läuft der Bot?" })}</Link>}
          />
        )}
      </main>
      <Footer />
    </div>
  )
}
