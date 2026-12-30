import Link from "next/link"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { SceneTile } from "@/components/site/blocks"
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { GUIDE, GUIDE_SCENES } from "@/lib/guide"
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
          scene="night" form="poster"
          title={text({ en: "How to do it", de: "So geht's" })}
          intro={text({ en: "Short steps for every task. If this is your first time, start at the top.", de: "Kurze Schritte für jede Aufgabe. Bist du neu, fang oben an." })}
          actions={
            <Link href={`/guide/${GUIDE[0].slug}`} className="btn btn-lg btn-flow">
              {text({ en: "Play the first song", de: "Erstes Lied spielen" })}
            </Link>
          }
        />
        <div className="wrap">
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {GUIDE.map((article, i) => (
              <li key={article.slug} className={i === 0 ? "sm:col-span-2" : undefined}>
                <SceneTile
                  href={`/guide/${article.slug}`}
                  scene={GUIDE_SCENES[article.slug] ?? "night"}
                  title={text(article.title)}
                  body={text(article.intro)}
                  note={text({ en: `${article.minutes} minutes`, de: `${article.minutes} Minuten` })}
                  big={i === 0}
                  className="h-full"
                />
              </li>
            ))}
            <li>
              <SceneTile href="/support-desk" scene="mail" title={text({ en: "Something else?", de: "Etwas anderes?" })} body={text({ en: "Three questions, then you know where to go. A person reads what you write.", de: "Drei Fragen, dann weißt du, wohin. Was du schreibst, liest ein Mensch." })} className="h-full" />
            </li>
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
