import { AnswerFinder } from "@/components/site/answer-finder"
import { HelpTree } from "@/components/site/help-tree"
import { FAQ_GROUPS } from "@/lib/faq"
import { jsonLd, questionPage } from "@/lib/json-ld"
import { getText, getTr } from "@/lib/ui-language-server"
import { PageHeader } from "@/components/site/page-header"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { ContactSections } from "@/components/contact-sections"
import { SupportDeskPanel } from "@/components/support-desk"

export { generateMetadata } from "./metadata"

export default async function SupportDeskPage() {
  const [text, tr] = await Promise.all([getText(), getTr()])
  const questions = FAQ_GROUPS.flatMap((group) => group.items).map(({ question, answer }) => ({ question: tr(question), answer: tr(answer) }))
  return (
    <div className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(questionPage(questions))} />
      <Navigation />

      <main>
        <PageHeader scene="mail" form="photo" title={text({ en: "What is stuck?", de: "Wo klemmt es?" })} />
        <section id="faq" className="wrap scroll-mt-20 pb-20">
          <AnswerFinder />
        </section>
        <div className="wrap pb-24"><HelpTree /></div>
        <ContactSections desk={<SupportDeskPanel />} />
      </main>
      <Footer />
    </div>
  )
}
