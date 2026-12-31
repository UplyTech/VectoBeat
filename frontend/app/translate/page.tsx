export const dynamic = "force-dynamic"

import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { PageHeader } from "@/components/site/page-header"
import { Workbench } from "@/components/translate/workbench"
import { orEmpty } from "@/lib/community/core"
import { entriesOf } from "@/lib/community/translators"
import { getViewer } from "@/lib/community/viewer"
import { buildPageMetadata } from "@/lib/seo"
import { REPOSITORY_URL } from "@/lib/site-links"
import { helpers, isNamed, progress } from "@/lib/translations"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Help translate VectoBeat | VectoBeat", de: "VectoBeat mit übersetzen | VectoBeat" }),
    description: text({ en: "Translate VectoBeat into your language, one sentence at a time. A Discord account is all you need.", de: "Übersetz VectoBeat in deine Sprache, Satz für Satz. Ein Discord-Konto genügt." }),
    path: "/translate",
    language: text.language,
  })
}

export default async function TranslatePage({ searchParams }: { searchParams: Promise<{ language?: string }> }) {
  const [text, viewer, languages, people, { language }] = await Promise.all([
    getText(),
    getViewer(),
    orEmpty((async () => progress())(), []),
    orEmpty((async () => helpers())(), []),
    searchParams,
  ])
  const [named, entries] = viewer ? await Promise.all([orEmpty((async () => isNamed(viewer.id))(), false), orEmpty((async () => entriesOf(viewer.id))(), [])]) : [false, []]
  return (
    <div>
      <Navigation />
      <main>
        <PageHeader
          scene="globe" form="split"
          title={text({ en: "Say it in your language.", de: "Sag es in deiner Sprache." })}
          intro={text({ en: "You see an English sentence and write what you would say. We read every suggestion, and what fits is on the website or in the bot a little later.", de: "Du siehst einen englischen Satz und schreibst, wie du ihn sagen würdest. Wir lesen jeden Vorschlag, und was passt, steht kurz darauf auf der Website oder im Bot." })}
          actions={<a href={`${REPOSITORY_URL}/tree/main/frontend/lib/i18n/messages`} target="_blank" rel="noopener noreferrer" className="btn btn-lg btn-line">{text({ en: "I'd rather use GitHub", de: "Lieber über GitHub" })}</a>}
        />
        {languages.length > 0 ? (
          <Workbench languages={languages} start={languages.find((entry) => entry.code === language)?.code ?? null} signedIn={Boolean(viewer)} named={named} entries={entries} />
        ) : (
          <p className="wrap pb-20 text-lg text-amber-300">{text({ en: "The list of sentences is not available right now. Please try again in a few minutes.", de: "Die Liste der Sätze ist gerade nicht da. Bitte versuch es in ein paar Minuten noch einmal." })}</p>
        )}
        <section className="wrap pb-24">
          <h2 className="text-3xl font-extrabold">{text({ en: "Who has helped", de: "Wer mitgemacht hat" })}</h2>
          {people.length > 0 ? (
            <ul className="mt-5 flex flex-wrap gap-x-8 gap-y-2 text-lg">
              {people.map((person, index) => <li key={index}><span className="font-semibold">{person.name}</span> <span className="text-foreground/65">{[...person.languages, ...(person.count || !person.languages.length ? [person.count === 1 ? text({ en: "1 sentence", de: "1 Satz" }) : text({ en: `${person.count} sentences`, de: `${person.count} Sätze` })] : [])].join(", ")}</span></li>)}
            </ul>
          ) : (
            <p className="mt-4 max-w-[52ch] text-lg text-foreground/75">{text({ en: "This list is still empty. Your name goes here if you want it to.", de: "Diese Liste ist noch leer. Hier steht dein Name, wenn du das möchtest." })}</p>
          )}
        </section>
      </main>
      <Footer />
    </div>
  )
}
