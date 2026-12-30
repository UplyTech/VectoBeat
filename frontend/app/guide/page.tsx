import Link from "next/link"
import { ArrowRight } from "lucide-react"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { GUIDE } from "@/lib/guide"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Guides for music on Discord | VectoBeat", de: "Anleitungen für Musik auf Discord | VectoBeat" }),
    description: text({ en: "Step by step: invite the bot, play the first song, set up DJ roles, plan a music evening, start a quiz and find out why there is no sound.", de: "Schritt für Schritt: Bot einladen, erstes Lied spielen, DJ-Rollen einrichten, einen Musikabend planen, ein Quiz starten und herausfinden, warum nichts zu hören ist." }),
    path: "/guide",
    keywords: ["discord music bot setup", "discord bot no sound", "how to add a music bot to discord"],
    language: text.language,
  })
}

export default async function GuidePage() {
  const text = await getText()
  return (
    <div>
      <Navigation />
      <main>
        <PageHeader
          ground="violet"
          object="lamp"
          title={text({ en: "How to do it", de: "So geht's" })}
          intro={text({ en: "Short steps for every task. If this is your first time, start at the top.", de: "Kurze Schritte für jede Aufgabe. Bist du neu, fang oben an." })}
          actions={
            <Link href={`/guide/${GUIDE[0].slug}`} className="btn btn-lg btn-flow">
              {text({ en: "Play the first song", de: "Erstes Lied spielen" })}
            </Link>
          }
        />
        <div className="wrap">
          <ul className="border-t border-border">
            {GUIDE.map((article) => (
              <li key={article.slug} className="border-b border-border">
                <Link href={`/guide/${article.slug}`} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 py-6">
                  <span>
                    <span className="block text-2xl font-semibold transition-colors group-hover:text-primary">{text(article.title)}</span>
                    <span className="mt-1 block max-w-[64ch] text-lg text-foreground/65">{text(article.intro)}</span>
                    <span className="mt-1 block text-foreground/60">{text({ en: `${article.minutes} minutes`, de: `${article.minutes} Minuten` })}</span>
                  </span>
                  <ArrowRight className="text-foreground/60 transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                </Link>
              </li>
            ))}
          </ul>
          <div className="mt-14 flex flex-wrap items-center gap-3">
            <p className="mr-3 text-lg text-foreground/70">{text({ en: "Your question is not here?", de: "Deine Frage ist nicht dabei?" })}</p>
            <SmartLink link={LINKS.support} className="btn btn-line" />
            <SmartLink link={LINKS.discord} className="btn btn-line" />
            <SmartLink link={LINKS.commands} className="btn btn-line" />
          </div>
        </div>
      </main>
      <Footer />
    </div>
  )
}
