import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { InquiryForm } from "@/components/forms/inquiry-form"
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { buildPageMetadata } from "@/lib/seo"
import { LINKS } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Enterprise | VectoBeat, the Discord music bot", de: "Enterprise | VectoBeat, der Musikbot für Discord" }),
    description: text({ en: "A plan for networks with several servers: your own name and logo, help with moving over, direct contact with the developer. Price on request.", de: "Ein Plan für Netzwerke mit mehreren Servern: eigener Name, eigenes Logo, Hilfe beim Umzug und direkter Kontakt zum Entwickler. Preis auf Anfrage." }),
    path: "/enterprise",
    language: text.language,
  })
}

export default async function EnterprisePage() {
  const text = await getText()
  const points = text({
    en: [
      ["Everything in Pro", "Unlimited queues, automatic actions, API, webhooks and exports."],
      ["Your name, your logo", "The bot appears under your own brand."],
      ["Hosted in Germany", "VectoBeat runs on a server in Germany. There are no other regions."],
      ["Direct contact with the developer", "Help with moving over and before big events. We usually reply within 2 working days, paid plans first."],
      ["Papers for your data protection officer", "Processing agreement, retention rules and proof of who changed what."],
      ["Invoice", "By bank transfer, monthly or yearly."],
    ],
    de: [
      ["Alles aus Pro", "Unbegrenzte Warteschlangen, automatische Aktionen, API, Webhooks und Exporte."],
      ["Dein Name, dein Logo", "Der Bot tritt unter deiner eigenen Marke auf."],
      ["Gehostet in Deutschland", "VectoBeat läuft auf einem Server in Deutschland. Andere Regionen gibt es nicht."],
      ["Direkter Kontakt zum Entwickler", "Hilfe beim Umzug und vor großen Events. Wir antworten meist innerhalb von 2 Werktagen, bezahlte Pläne zuerst."],
      ["Unterlagen für den Datenschutz", "Auftragsverarbeitung, Aufbewahrungsregeln und der Nachweis, wer was geändert hat."],
      ["Rechnung", "Per Überweisung, monatlich oder jährlich."],
    ],
  })
  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          ground="violet"
          object="server"
          title={text({ en: "For networks, not just servers.", de: "Für Netzwerke, nicht nur Server." })}
          intro={text({ en: "Several servers, large events or your own brand? Tell us what you need, and we name you a price for exactly that.", de: "Mehrere Server, große Events oder eine eigene Marke? Sag uns, was du brauchst, und wir nennen dir einen Preis genau dafür." })}
          actions={<a href="#inquiry" className="btn btn-lg btn-flow">{text({ en: "Ask for a price", de: "Preis anfragen" })}</a>}
        />
        <section className="wrap">
          <dl className="grid gap-x-14 border-t border-border md:grid-cols-2">
            {points.map(([title, body]) => (
              <div key={title} className="border-b border-border py-6">
                <dt className="text-xl font-semibold">{title}</dt>
                <dd className="mt-1.5 text-lg text-foreground/70">{body}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-lg text-foreground/70">
            {text({ en: "One server only? ", de: "Nur ein Server? " })}
            <SmartLink link={LINKS.pricing} className="font-medium text-primary underline underline-offset-4">
              {text({ en: "Then Pro is cheaper for you.", de: "Dann ist Pro günstiger für dich." })}
            </SmartLink>
          </p>
        </section>
        <section id="inquiry" className="wrap grid scroll-mt-20 gap-x-14 gap-y-8 pt-28 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
          <div>
            <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "Tell us about it", de: "Erzähl uns davon" })}</h2>
            <p className="mt-4 text-lg text-foreground/70">{text({ en: "No sales call needed. You get an answer by email with a price and a date.", de: "Ohne Verkaufsgespräch. Du bekommst eine Antwort per E-Mail, mit Preis und Termin." })}</p>
          </div>
          <InquiryForm
            topic="enterprise"
            subject="Enterprise inquiry"
            extras={[
              { name: "size", label: { en: "Members on all servers", de: "Mitglieder auf allen Servern" }, options: [{ en: "Up to 1,000", de: "Bis 1.000" }, { en: "1,000 to 10,000", de: "1.000 bis 10.000" }, { en: "10,000 to 100,000", de: "10.000 bis 100.000" }, { en: "More than 100,000", de: "Mehr als 100.000" }] },
              { name: "servers", label: { en: "Number of servers", de: "Anzahl der Server" }, options: [{ en: "1", de: "1" }, { en: "2 to 5", de: "2 bis 5" }, { en: "6 to 20", de: "6 bis 20" }, { en: "More than 20", de: "Mehr als 20" }] },
              { name: "start", label: { en: "When should it start?", de: "Wann soll es losgehen?" }, placeholder: { en: "e.g. before our event in March", de: "z. B. vor unserem Event im März" } },
            ]}
            message={{ label: { en: "What do you have in mind?", de: "Was hast du vor?" }, placeholder: { en: "Events, own branding, data protection, anything that matters to you", de: "Events, eigenes Branding, Datenschutz, alles, was dir wichtig ist" } }}
            button={{ en: "Send request", de: "Anfrage senden" }}
          />
        </section>
      </main>
      <Footer />
    </div>
  )
}
