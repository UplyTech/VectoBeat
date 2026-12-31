export const dynamic = "force-dynamic"

import Footer from "@/components/footer"
import { Dictionary } from "@/components/glossary/dictionary"
import Navigation from "@/components/navigation"
import { Band } from "@/components/site/blocks"
import { PageHeader } from "@/components/site/page-header"
import { TERMS } from "@/lib/glossary"
import { jsonLd } from "@/lib/json-ld"
import { buildPageMetadata, siteUrl } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Glossary: Discord and music words explained | VectoBeat", de: "Lexikon: Wörter rund um Discord und Musik | VectoBeat" }),
    description: text({ en: "What is a shard, a drop, BPM or a stage channel? Short explanations of the words you meet on a Discord server with music.", de: "Was ist ein Shard, ein Drop, BPM oder ein Stage-Kanal? Kurz erklärt, was dir auf einem Discord-Server mit Musik begegnet." }),
    path: "/glossary",
    language: text.language,
  })
}

export default async function GlossaryPage() {
  const text = await getText()
  return (
    <div className="overflow-x-clip">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd({ "@context": "https://schema.org", "@type": "DefinedTermSet", name: "VectoBeat", url: `${siteUrl}/glossary`, hasDefinedTerm: TERMS.map((term) => ({ "@type": "DefinedTerm", name: text(term.term), description: text(term.short), url: `${siteUrl}/glossary#${term.id}` })) })} />
      <Navigation />
      <main>
        <PageHeader scene="ideas" form="poster" title={text({ en: "What does that mean?", de: "Was heißt das denn?" })} intro={text({ en: `${TERMS.length} words you hear in a voice channel and never dared to ask about.`, de: `${TERMS.length} Wörter, die im Sprachkanal fallen und nach denen du dich nie zu fragen getraut hast.` })} />
        <Band tone="reading" className="-mb-24"><Dictionary terms={TERMS} /></Band>
      </main>
      <Footer />
    </div>
  )
}
