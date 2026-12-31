export const dynamic = "force-dynamic"

import { Words } from "@/components/site/words"
import Link from "next/link"
import { Check, Minus } from "lucide-react"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { Plans } from "@/components/plans"
import { ClosingCta } from "@/components/site/closing-cta"
import { Faq } from "@/components/site/faq"
import { Band, Head, Slips } from "@/components/site/blocks"
import { PageHeader } from "@/components/site/page-header"
import { T } from "@/components/site/t"
import { FAQ_GROUPS } from "@/lib/faq"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { paymentsEnabled } from "@/lib/payments"
import { buildPageMetadata, siteUrl } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"
import { cn } from "@/lib/utils"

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

const TIERS = Object.keys(MEMBERSHIP_TIERS) as MembershipTier[]

/** The only plan comparison on the site. */
const COMPARISON_ROWS: Array<{ feature: string; tiers: Record<MembershipTier, string | boolean> }> = [
  {
    feature: "Music sources",
    tiers: { free: "5 sources", starter: "15 sources", pro: "All sources", enterprise: "All sources" },
  },
  {
    feature: "Queue length",
    tiers: { free: "100 songs", starter: "50,000 songs", pro: "50,000 songs", enterprise: "50,000 songs" },
  },
  {
    feature: "Longest song",
    tiers: { free: "10 minutes", starter: "12 minutes", pro: "No limit", enterprise: "No limit" },
  },
  {
    feature: "Sound",
    tiers: { free: "Soft, with less treble", starter: "Soft, with less treble", pro: "Full, with all the treble", enterprise: "Full, with all the treble" },
  },
  {
    feature: "Saved playlists",
    tiers: { free: false, starter: "50", pro: "Unlimited", enterprise: "Unlimited" },
  },
  {
    feature: "Automatic actions and suggestions",
    tiers: { free: "Manual", starter: "Manual", pro: "All of it", enterprise: "Set up with you" },
  },
  {
    feature: "Analytics and exports",
    tiers: { free: "Server totals", starter: "Per server", pro: "API, CSV and JSON export", enterprise: "Made to fit" },
  },
  {
    feature: "Own prefix and colours",
    tiers: { free: false, starter: true, pro: true, enterprise: true },
  },
  {
    feature: "API access",
    tiers: { free: false, starter: false, pro: true, enterprise: true },
  },
  {
    feature: "Your own name and logo",
    tiers: { free: false, starter: false, pro: false, enterprise: true },
  },
  {
    feature: "Support answers you first",
    tiers: { free: false, starter: true, pro: true, enterprise: true },
  },
]

const Value = ({ value }: { value: string | boolean }) => {
  if (value === true) return <Check aria-label="Yes" size={20} className="text-primary" />
  if (value === false) return <Minus aria-label="No" size={20} className="text-foreground/60" />
  return <T>{value}</T>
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData).replace(/</g, "\u003c") }} />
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

        <Band tone="violet" id="compare" className="mt-24">
          <h2 className="text-4xl font-extrabold sm:text-6xl"><Words>{text({ en: "Side by side", de: "Im Vergleich" })}</Words></h2>
          <table className="mt-10 hidden w-full table-fixed text-left text-lg md:table">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="w-[30%] py-4 pr-4 font-medium text-foreground/60">{text({ en: "What you get", de: "Was du bekommst" })}</th>
                {TIERS.map((id) => (
                  <th key={id} scope="col" className={cn("px-4 py-4 font-display text-xl font-extrabold", id === "pro" && "text-primary")}>
                    {MEMBERSHIP_TIERS[id].name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="border-b border-border/70">
                  <th scope="row" className="py-4 pr-4 font-semibold">
                    <T>{row.feature}</T>
                  </th>
                  {TIERS.map((id) => (
                    <td key={id} className={cn("px-4 py-4 text-foreground/75", id === "pro" && "bg-black/25 font-medium text-foreground")}>
                      <Value value={row.tiers[id]} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="mt-6 space-y-3 md:hidden">
            {TIERS.map((id) => (
              <details key={id} open={id === "pro"} className="group bg-black/25 px-5">
                <summary className="font-display flex min-h-14 cursor-pointer list-none items-center justify-between text-xl font-extrabold [&::-webkit-details-marker]:hidden">
                  {MEMBERSHIP_TIERS[id].name}
                  <span className="text-primary transition-transform group-open:rotate-180">▾</span>
                </summary>
                <dl className="border-t border-border pb-3">
                  {COMPARISON_ROWS.map((row) => (
                    <div key={row.feature} className="flex items-center justify-between gap-4 border-b border-border/50 py-3 last:border-0">
                      <dt className="text-foreground/75">
                        <T>{row.feature}</T>
                      </dt>
                      <dd className="shrink-0 text-right font-medium">
                        <Value value={row.tiers[id]} />
                      </dd>
                    </div>
                  ))}
                </dl>
              </details>
            ))}
          </div>
        </Band>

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
