import { LINKS } from "@/lib/site-links"
import { SmartLink } from "@/components/site/smart-link"
import { getText } from "@/lib/ui-language-server"
import { PageHeader } from "@/components/site/page-header"
import Link from "next/link"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"

export default async function NotFound() {
  const text = await getText()
  return (
    <div>
      <Navigation />
      <main>
        <PageHeader
          object="record"
          title={text({ en: "This track does not exist.", de: "Diesen Track gibt es nicht." })}
          intro={text({ en: "The address is wrong or the page has moved.", de: "Die Adresse stimmt nicht oder die Seite ist umgezogen." })}
          actions={
            <>
              <Link href="/" className="btn btn-flow">{text({ en: "To the home page", de: "Zur Startseite" })}</Link>
              <SmartLink link={LINKS.guide} className="btn btn-line" />
              <SmartLink link={LINKS.support} className="btn btn-line" />
            </>
          }
        />
      </main>
      <Footer />
    </div>
  )
}
