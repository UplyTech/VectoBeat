"use client"

/** Thanks for a donation. */
import { PageHeader } from "@/components/site/page-header"
import { SmartLink } from "@/components/site/smart-link"
import { LINKS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import Link from "next/link"

export const DonationThanks = () => {
  const text = useText()

  return (
    <div>
      <Navigation />
      <main>
        <PageHeader
          object="record"
          title={text({ en: "Thank you. Really.", de: "Danke. Wirklich." })}
          intro={text({ en: "Your support pays for the servers the music runs on. Stripe sends you a confirmation by email.", de: "Deine Unterstützung bezahlt die Server, auf denen die Musik läuft. Stripe schickt dir eine Bestätigung per E-Mail." })}
          actions={<>
            <Link href="/" className="btn btn-flow">
              {text({ en: "To the home page", de: "Zur Startseite" })}
            </Link>
            <SmartLink link={LINKS.discord} className="btn btn-line" />
          </>} />
      </main>
      <Footer />
    </div>
  )
}
