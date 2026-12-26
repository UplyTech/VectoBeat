import { Faq } from "@/components/site/faq"
import { getText } from "@/lib/ui-language-server"
import { PageHeader } from "@/components/site/page-header"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { ContactSections } from "@/components/contact-sections"
import { SupportDeskPanel } from "@/components/support-desk"
import { FAQ_GROUPS } from "@/lib/faq"

export { generateMetadata } from "./metadata"

export default async function SupportDeskPage() {
  const text = await getText()
  return (
    <div className="min-h-screen">
      <Navigation />

      <main>
      <PageHeader
        object="bubble"
        title={text({ en: "How can we help?", de: "Wobei können wir helfen?" })}
        intro={text({ en: "Open a ticket, look at your open cases or find the answer right below. We usually reply within 2 working days, paid plans first.", de: "Öffne ein Ticket, sieh nach deinen offenen Fällen oder finde die Antwort gleich hier unten. Wir antworten meist innerhalb von 2 Werktagen, bezahlte Pläne zuerst." })}
      />

      <section className="w-full px-4 py-20">
        <div className="max-w-6xl mx-auto space-y-12">
          <SupportDeskPanel />

        </div>
      </section>

      <ContactSections />

      <section id="faq" className="scroll-mt-16 w-full py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="mb-8 text-4xl font-extrabold sm:text-5xl">{text({ en: "Asked often", de: "Oft gefragt" })}</h2>
          <Faq items={FAQ_GROUPS.flatMap((group) => group.items)} />
        </div>
      </section>

      </main>
      <Footer />
    </div>
  )
}
