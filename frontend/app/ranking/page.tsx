import { Friends } from "@/components/community/friends"
import { Rankings } from "@/components/community/rankings"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { PageHeader } from "@/components/site/page-header"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Rankings | VectoBeat", de: "Ranglisten | VectoBeat" }),
    description: text({ en: "Who has added the most songs this month: on your server, among friends and over all servers.", de: "Wer diesen Monat die meisten Lieder hinzugefügt hat: auf deinem Server, unter Freunden und über alle Server." }),
    path: "/ranking",
    language: text.language,
  })
}

export default async function RankingPage() {
  const text = await getText()
  return (
    <div className="min-h-screen">
      <Navigation />
      <main>
        <PageHeader
          scene="podium" form="split"
          title={text({ en: "Who picks the music?", de: "Wer macht die Musik?" })}
          intro={text({ en: "The most songs added this month. Only people who want to be counted are in here.", de: "Die meisten hinzugefügten Lieder in diesem Monat. Hier stehen nur Leute, die gezählt werden wollen." })}
        />
        <Rankings />
        <Friends />
      </main>
      <Footer />
    </div>
  )
}
