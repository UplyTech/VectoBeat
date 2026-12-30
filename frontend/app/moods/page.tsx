export const dynamic = "force-dynamic"

import Footer from "@/components/footer"
import { MoodStage } from "@/components/moods/mood-stage"
import Navigation from "@/components/navigation"
import { ClosingCta } from "@/components/site/closing-cta"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Music for every mood | VectoBeat", de: "Musik für jede Stimmung | VectoBeat" }),
    description: text({ en: "Party, study, late at night or on the road: choose a mood, listen in and copy the command for your Discord server.", de: "Party, Lernen, spät nachts oder unterwegs: Stimmung wählen, reinhören und den Befehl für deinen Discord-Server kopieren." }),
    path: "/moods",
    language: text.language,
  })
}

export default async function MoodsPage() {
  const text = await getText()
  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <MoodStage />
        <ClosingCta title={text({ en: "The bot looks for the songs.", de: "Die Lieder sucht der Bot." })} body={text({ en: "You only say what kind of evening it is.", de: "Du sagst nur, was für ein Abend es wird." })} object="headphones" second={LINKS.playlists} flush />
      </main>
      <Footer />
    </div>
  )
}
