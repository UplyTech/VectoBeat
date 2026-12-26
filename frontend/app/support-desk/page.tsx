import { AnswerFinder } from "@/components/site/answer-finder"
import { getText } from "@/lib/ui-language-server"
import { PageHeader } from "@/components/site/page-header"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { ContactSections } from "@/components/contact-sections"
import { SupportDeskPanel } from "@/components/support-desk"

export { generateMetadata } from "./metadata"

export default async function SupportDeskPage() {
  const text = await getText()
  return (
    <div className="min-h-screen">
      <Navigation />

      <main>
        <PageHeader form="article" title={text({ en: "What is stuck?", de: "Wo klemmt es?" })} />
        <section id="faq" className="wrap scroll-mt-20 pb-20">
          <AnswerFinder />
        </section>
        <ContactSections desk={<SupportDeskPanel />} />
      </main>
      <Footer />
    </div>
  )
}
