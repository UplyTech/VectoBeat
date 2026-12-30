export const dynamic = "force-dynamic"

import Link from "next/link"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { LiveStatus } from "@/components/site/live-status"
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { GET as readStatus } from "@/app/api/status-summary/route"
import { getBotMetricHistory } from "@/lib/db"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Status | VectoBeat, the Discord music bot", de: "Status | VectoBeat, der Musikbot für Discord" }),
    description: text({ en: "Is VectoBeat online? Live check of the bot and the website, with response time.", de: "Ist VectoBeat online? Bot und Website live geprüft, mit Antwortzeit." }),
    path: "/status",
    language: text.language,
  })
}

export default async function StatusPage() {
  const [text, initial, rows] = await Promise.all([getText(), readStatus().then((response) => response.json()), getBotMetricHistory(48).catch(() => [])])
  const history = rows.map((row) => ({ at: new Date(row.recordedAt).toISOString(), ms: Number(row.avgResponseMs) || 0 }))
  return (
    <div>
      <Navigation />
      <main>
        <PageHeader
          scene="clock" form="split"
          title={text({ en: "Is it running?", de: "Läuft er?" })}
          intro={text({ en: "This page asks the bot every 30 seconds. If it stays silent, you see it here before anyone writes a post about it.", de: "Diese Seite fragt den Bot alle 30 Sekunden. Schweigt er, siehst du es hier, bevor jemand einen Beitrag darüber schreibt." })}
        />
        <div className="wrap">
          <LiveStatus initial={initial} history={history} />
          <section className="pt-20">
            <h2 className="text-3xl font-extrabold">{text({ en: "Green here, silent for you?", de: "Hier grün, bei dir still?" })}</h2>
            <p className="mt-3 max-w-[60ch] text-lg text-foreground/70">{text({ en: "Then it is usually a permission in your channel. The guide shows the three places to look.", de: "Dann liegt es meist an einem Recht in deinem Kanal. Die Anleitung zeigt die drei Stellen, an denen du nachsiehst." })}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link href="/guide/no-sound" className="btn btn-flow">{text({ en: "Find the fault", de: "Fehler finden" })}</Link>
              <SmartLink link={LINKS.discord} className="btn btn-line" />
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
