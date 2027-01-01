import Footer from "@/components/footer"
import { InquiryForm } from "@/components/forms/inquiry-form"
import Navigation from "@/components/navigation"
import { Slips } from "@/components/site/blocks"
import { PageHeader } from "@/components/site/page-header"
import { Words } from "@/components/site/words"
import { buildPageMetadata } from "@/lib/seo"
import { REPOSITORY_URL } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"
import { CASES, POINTS, QUESTIONS } from "./_parts/words"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Licence for your own copy | VectoBeat", de: "Lizenz für deine eigene Kopie | VectoBeat" }),
    description: text({ en: "Everybody may read and change the code of VectoBeat and run it at home. Public operation needs a licence from UplyTech, on request.", de: "Den Code von VectoBeat darf jeder lesen, ändern und zu Hause laufen lassen. Öffentlicher Betrieb braucht eine Lizenz von UplyTech, auf Anfrage." }),
    path: "/licence",
    language: text.language,
  })
}

export default async function LicencePage() {
  const text = await getText()
  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          scene="workshop" form="split"
          title={text({ en: "Run your own copy.", de: "Betreib deine eigene Kopie." })}
          intro={text({ en: "The code is there for everybody to read, and at home you can start it right away. If others are supposed to use it too, you need a licence from us.", de: "Den Code kann jeder lesen, und zu Hause kannst du ihn sofort starten. Sollen ihn auch andere benutzen, brauchst du eine Lizenz von uns." })}
          actions={
            <>
              <a href="#request" className="btn btn-lg btn-flow">{text({ en: "Ask for a licence", de: "Lizenz anfragen" })}</a>
              <a href={REPOSITORY_URL} target="_blank" rel="noopener noreferrer" className="btn btn-lg btn-line">{text({ en: "Read the code", de: "Code ansehen" })}</a>
            </>
          }
        />
        <section className="wrap">
          <Slips level="h2" items={CASES.map(({ title, body }) => [text(title), text(body)] as const)} />
        </section>
        <section className="wrap grid gap-x-14 gap-y-8 pt-28 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
          <h2 className="text-4xl font-extrabold sm:text-5xl"><Words>{text({ en: "What applies with a licence", de: "Was mit Lizenz gilt" })}</Words></h2>
          <dl className="grid gap-7 text-lg">
            {POINTS.map(({ title, body }) => (
              <div key={title.en}>
                <dt className="font-display text-2xl font-extrabold">{text(title)}</dt>
                <dd className="mt-1.5 text-foreground/75">{text(body)}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section id="request" className="wrap grid scroll-mt-20 gap-x-14 gap-y-8 pt-28 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
          <div>
            <h2 className="text-4xl font-extrabold sm:text-5xl"><Words>{text({ en: "Ask for a licence", de: "Lizenz anfragen" })}</Words></h2>
            <p className="mt-4 text-lg text-foreground/70">{text({ en: "Tell us in a few sentences what you have in mind. You get an answer by email, and the contract before anything costs money.", de: "Schreib uns in ein paar Sätzen, was du vorhast. Du bekommst eine Antwort per E-Mail, und den Vertrag, bevor irgendetwas kostet." })}</p>
          </div>
          <InquiryForm
            topic="licence"
            subject="Licence request"
            extras={QUESTIONS}
            message={{ label: { en: "What do you want to do with it?", de: "Was möchtest du damit machen?" }, placeholder: { en: "Who is going to use it, and what do you want to change?", de: "Wer soll es benutzen, und was möchtest du ändern?" } }}
            button={{ en: "Send request", de: "Anfrage senden" }}
          />
        </section>
      </main>
      <Footer />
    </div>
  )
}
