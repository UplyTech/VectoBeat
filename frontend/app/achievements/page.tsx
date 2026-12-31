export const dynamic = "force-dynamic"

import { AchievementWall } from "@/components/community/achievement-wall"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { PageHeader } from "@/components/site/page-header"
import { redeeming } from "@/lib/community/pro-days"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Achievements | VectoBeat", de: "Erfolge | VectoBeat" }),
    description: text({ en: "Records, patches, pins and concert tickets that you and your server collect with VectoBeat.", de: "Schallplatten, Aufnäher, Anstecker und Konzertkarten, die du und dein Server mit VectoBeat sammeln." }),
    path: "/achievements",
    language: text.language,
  })
}

export default async function AchievementsPage() {
  const text = await getText()
  return (
    <div className="min-h-screen">
      <Navigation />
      <main>
        <PageHeader
          scene="shelf" form="poster"
          title={text({ en: "Something for the wall.", de: "Was für die Wand." })}
          intro={text({ en: "Records for the music, patches for your server, pins for people who join in, and a ticket for every special evening.", de: "Schallplatten für die Musik, Aufnäher für deinen Server, Anstecker für alle, die mitmachen, und eine Karte für jeden besonderen Abend." })}
        />
        <AchievementWall redeeming={redeeming()} />
      </main>
      <Footer />
    </div>
  )
}
