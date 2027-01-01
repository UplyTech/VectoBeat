import { Words } from "@/components/site/words"
import Link from "next/link"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { Plans } from "@/components/plans"
import { ClosingCta } from "@/components/site/closing-cta"
import { Faq } from "@/components/site/faq"
import { Head, Slips } from "@/components/site/blocks"
import { PageHeader } from "@/components/site/page-header"
import { FAQ_GROUPS } from "@/lib/faq"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { paymentsEnabled } from "@/lib/payments"
import { jsonLd } from "@/lib/json-ld"
import { buildPageMetadata, siteUrl } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"
import { TIERS } from "./_parts/rows"
import { PlanComparison } from "./_parts/plan-comparison"

export const dynamic = "force-dynamic"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Pricing | VectoBeat, the Discord music bot", de: "Preise | VectoBeat, der Musikbot für Discord" }),
    description: text({ en: "Free for €0, Starter for €6.99, Pro for €14.99 a month and Enterprise on request. Compare what each plan brings to your Discord server.", de: "Free für 0 €, Starter für 6,99 €, Pro für 14,99 € im Monat, Enterprise auf Anfrage. Vergleiche, was jeder Plan deinem Discord-Server bringt." }),
    path: "/pricing",
    keywords: ["vectobeat pricing", "discord music bot price", "free discord music bot", "discord bot premium"],
    language: text.language,
  })
}

export default async function PricingPage() {
  const text = await getText()
  const currency = (process.env.NEXT_PUBLIC_PRICING_CURRENCY || "EUR").toUpperCase()
  // Only plans with a fixed price are offers; Enterprise is priced on request.
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: "VectoBeat plans",
    description: "Music bot for Discord with a free plan and paid upgrades per server.",
    url: `${siteUrl}/pricing`,
    offers: TIERS.filter((id) => MEMBERSHIP_TIERS[id].monthlyPrice !== null).map((id) => ({
      "@type": "Offer",
      name: MEMBERSHIP_TIERS[id].name,
      price: String(MEMBERSHIP_TIERS[id].monthlyPrice ?? 0),
      priceCurrency: currency,
      description: MEMBERSHIP_TIERS[id].description,
      availability: id === "free" || paymentsEnabled() ? "https://schema.org/InStock" : "https://schema.org/PreOrder",
      url: `${siteUrl}/pricing#${id}`,
    })),
  }

  const picks: Array<{ tier: MembershipTier; who: string; why: string }> = [
    { tier: "free", who: text({ en: "You and your friends", de: "Du und deine Freunde" }), why: text({ en: "One evening, one queue, up to 100 songs. That is all most groups ever need.", de: "Ein Abend, eine Warteschlange, bis zu 100 Lieder. Mehr brauchen die meisten Runden nie." }) },
    { tier: "starter", who: text({ en: "A study group or a clan", de: "Eine Lerngruppe oder ein Clan" }), why: text({ en: "Saved playlists, a queue for up to 50,000 songs, and your own colour.", de: "Gespeicherte Playlists, eine Warteschlange für bis zu 50.000 Lieder und eine eigene Farbe." }) },
    { tier: "pro", who: text({ en: "Streams, events, big communities", de: "Streams, Events, große Communitys" }), why: text({ en: "Actions that run by themselves, exports and the API.", de: "Aktionen, die von selbst laufen, Exporte und die API." }) },
    { tier: "enterprise", who: text({ en: "Several servers, one team", de: "Mehrere Server, ein Team" }), why: text({ en: "Your name and logo, help with moving over, and direct contact with the developer.", de: "Dein Name und Logo, Hilfe beim Umzug und direkter Kontakt zum Entwickler." }) },
  ]

  return (
    <div>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structuredData)} />
      <Navigation />
      <main>
        <PageHeader
          scene="coins" form="split"
          title={text({ en: "Start free.", de: "Fang kostenlos an." })}
          intro={text({ en: "A plan belongs to one server. Upgrade when you miss something, cancel in the Control Panel when you no longer need it.", de: "Ein Plan gehört zu einem Server. Buch dazu, wenn dir etwas fehlt, und kündige im Control Panel, wenn du es nicht mehr brauchst." })}
        />

        <section className="wrap">
          <h2 className="sr-only"><Words>{text({ en: "Plans", de: "Pläne" })}</Words></h2>
          <Plans paymentsEnabled={paymentsEnabled()} />
          <p className="mt-5 text-base text-foreground/60">{text({ en: "All prices are total prices. Payment runs through Stripe. We usually reply to support requests within 2 working days; paid plans are answered first.", de: "Alle Preise sind Endpreise. Die Bezahlung läuft über Stripe. Supportanfragen beantworten wir meist innerhalb von 2 Werktagen, bezahlte Pläne zuerst." })}</p>
        </section>


        <section className="wrap pt-24">
          <Head title={text({ en: "Who is which plan for?", de: "Welcher Plan passt zu wem?" })} className="mb-10" />
          <Slips items={picks.map((pick) => [pick.who, <span key={pick.tier}><strong>{MEMBERSHIP_TIERS[pick.tier].name}.</strong> {pick.why}</span>])} />
        </section>

        <PlanComparison text={text} />

        <section className="wrap grid gap-x-14 gap-y-8 pt-24 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
          <div>
            <h2 className="text-4xl font-extrabold sm:text-5xl"><Words>{text({ en: "Before you pay", de: "Bevor du zahlst" })}</Words></h2>
            <p className="mt-4 text-lg text-foreground/70">
              {text({ en: "Something else on your mind? ", de: "Noch etwas anderes? " })}
              <Link href="/support-desk#faq" className="font-medium text-primary underline underline-offset-4">
                {text({ en: "All questions", de: "Alle Fragen" })}
              </Link>
            </p>
          </div>
          <Faq items={FAQ_GROUPS[0].items} />
        </section>

        <ClosingCta title={text({ en: "Start free. Decide later.", de: "Fang gratis an. Entscheide später." })} object="record" />
      </main>
      <Footer />
    </div>
  )
}
