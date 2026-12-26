export const dynamic = "force-dynamic"

import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import Script from "next/script"
import Link from "next/link"
import { Check, X } from "lucide-react"
import { DISCORD_BOT_INVITE_URL } from "@/lib/config"
import { fetchHomeMetrics } from "@/lib/fetch-home-metrics"
import { formatCountWithPlus } from "@/lib/format-number"
import { HomePlanCarousel } from "@/components/home-plan-carousel"
import { MEMBERSHIP_TIERS, type MembershipTier } from "@/lib/memberships"
import { buildPageMetadata, siteUrl } from "@/lib/seo"

const formatTemplate = (template?: string, vars: Record<string, string | number> = {}) => {
  if (!template) return ""
  return Object.entries(vars).reduce(
    (text, [token, value]) => text.replaceAll(`{{${token}}}`, String(value)),
    template,
  )
}

export const metadata = buildPageMetadata({
  title: "Pricing | VectoBeat Plans for Discord Music and Analytics",
  description:
    "Compare VectoBeat plans for Discord: premium audio streaming, automation, analytics, and support tiers for every community size.",
  path: "/pricing",
  keywords: [
    "vectobeat pricing",
    "discord music bot pricing",
    "discord analytics pricing",
    "premium discord bot",
    "discord server monetization",
    "discord automation pricing",
    "lavalink v4 pricing",
    "discord music subscription",
  ],
  image: {
    url: "/discord-music-bot-dashboard-interface-with-wavefor.jpg",
    width: 1200,
    height: 630,
    alt: "VectoBeat pricing dashboard with Discord music analytics",
  },
})

const COMPARISON_COLUMNS = (Object.entries(MEMBERSHIP_TIERS) as Array<[MembershipTier, (typeof MEMBERSHIP_TIERS)[MembershipTier]]>).map(
  ([tier, details]) => ({ tier, label: details.name }),
)

/** The only plan comparison on the site. */
const COMPARISON_ROWS: Array<{ feature: string; tiers: Record<MembershipTier, string | boolean> }> = [
  {
    feature: "Music sources",
    tiers: { free: "5 sources", starter: "15 sources", pro: "Unlimited", growth: "Unlimited", scale: "Unlimited", enterprise: "Unlimited" },
  },
  {
    feature: "Queue length",
    tiers: { free: "100 tracks", starter: "Unlimited", pro: "Unlimited", growth: "Unlimited", scale: "Unlimited", enterprise: "Unlimited" },
  },
  {
    feature: "Lossless Discord playback",
    tiers: { free: "Basic quality", starter: "Enhanced", pro: "Lossless", growth: "Lossless", scale: "Lossless", enterprise: "Lossless, regional routing" },
  },
  {
    feature: "Saved playlists",
    tiers: { free: false, starter: "50+", pro: "Unlimited", growth: "Unlimited", scale: "Unlimited", enterprise: "Unlimited" },
  },
  {
    feature: "Automation and queue AI",
    tiers: { free: "Manual", starter: "Preset flows", pro: "Full toolkit", growth: "Full toolkit", scale: "Advanced", enterprise: "Custom playbooks" },
  },
  {
    feature: "Analytics and exports",
    tiers: { free: "Community stats", starter: "Server insights", pro: "CSV and JSON export", growth: "API and exports", scale: "BI-ready", enterprise: "Custom data feeds" },
  },
  {
    feature: "Custom prefix and branding",
    tiers: { free: false, starter: true, pro: true, growth: true, scale: true, enterprise: true },
  },
  {
    feature: "API access",
    tiers: { free: false, starter: false, pro: true, growth: true, scale: true, enterprise: true },
  },
  {
    feature: "White-label options",
    tiers: { free: false, starter: false, pro: false, growth: false, scale: true, enterprise: true },
  },
  {
    feature: "Support requests answered first",
    tiers: { free: false, starter: false, pro: true, growth: true, scale: true, enterprise: true },
  },
]

export default async function PricingPage() {
  const metrics = await fetchHomeMetrics()

  const serverCountDisplay = formatCountWithPlus(metrics?.totals.serverCount)
  const userCountDisplay = formatCountWithPlus(metrics?.totals.activeUsers)
  const streamsDisplay = formatCountWithPlus(metrics?.totals.totalStreams)
  const uptimeValue = metrics?.totals.uptimeLabel ?? "0%"
  const responseTimeValue = metrics?.totals.responseTimeMs
  const avgResponse =
    typeof responseTimeValue === "number" && Number.isFinite(responseTimeValue)
      ? `${Math.max(Math.round(responseTimeValue), 0)}ms`
      : "0ms"

  const templateVars = {
    servers: serverCountDisplay,
    listeners: userCountDisplay,
    streams: streamsDisplay,
    latency: avgResponse,
    uptime: uptimeValue,
  }

  const render = (template?: string, extraVars?: Record<string, string | number>) =>
    formatTemplate(template, { ...templateVars, ...extraVars })

  const pricingCurrency = (process.env.NEXT_PUBLIC_PRICING_CURRENCY || "EUR").toUpperCase()
  const formatPrice = (amount: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: pricingCurrency }).format(amount)
  const tierEntries = Object.entries(MEMBERSHIP_TIERS)
  const planOffers = tierEntries.map(([tierKey, tier]) => ({
    "@type": "Offer",
    name: `${tier.name} Plan`,
    price: String(tier.monthlyPrice ?? 0),
    priceCurrency: pricingCurrency,
    description: tier.description,
    availability: "https://schema.org/InStock",
    url: `${siteUrl}/pricing#${tierKey}`,
  }))
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Product",
      name: "VectoBeat Discord Music Bot Plans",
      description:
        "Premium Discord music bot subscriptions with hi-fi streaming, automation, and analytics.",
      url: `${siteUrl}/pricing`,
      offers: planOffers,
    },
  ]
  return (
    <div className="min-h-screen bg-background">
      <Script id="vectobeat-pricing-schema" type="application/ld+json" strategy="afterInteractive">
        {JSON.stringify(structuredData)}
      </Script>
      <Navigation />

      <section className="relative w-full px-4 border-b border-border overflow-hidden pt-32 pb-20">
        <div className="absolute inset-0 overflow-hidden">
          <div className="absolute top-20 right-10 w-72 h-72 bg-primary/20 rounded-full blur-3xl opacity-40" />
        </div>
        <div className="relative max-w-6xl mx-auto text-center space-y-6">
          <h1 className="text-5xl md:text-6xl font-bold">Simple, transparent pricing</h1>
          <p className="text-xl text-foreground/70 max-w-3xl mx-auto">
            Each plan belongs to one Discord server. Start free, upgrade when you grow, and cancel in the Control Panel at any time.
          </p>
        </div>
      </section>

      <section className="w-full py-20 px-4">
        <div className="max-w-6xl mx-auto space-y-6 text-center">
          <div>
            <h2 className="text-4xl font-bold mb-4">Choose the plan built for your community</h2>
            <p className="text-sm text-foreground/60">
              Drag, swipe, or use the arrows to see every plan.
            </p>
          </div>
          <HomePlanCarousel />
        </div>
      </section>



      <section className="w-full py-20 px-4 bg-card/30 border-y border-border">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-4xl font-bold mb-12 text-center">Plan comparison</h2>
          <div className="overflow-x-auto border border-border/40 bg-background/80 rounded-lg">
            <table className="min-w-full text-sm">
              <thead>
                <tr>
                  <th scope="col" className="text-left px-6 py-4 font-semibold text-foreground/70">
                    Feature
                  </th>
                  {COMPARISON_COLUMNS.map((column) => (
                    <th key={column.tier} scope="col" className="px-6 py-4 text-center font-semibold text-foreground/70">
                      {column.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {COMPARISON_ROWS.map((row, idx) => (
                  <tr key={`${row.feature}-${idx}`} className="border-t border-border/30">
                    <th scope="row" className="px-6 py-4 font-medium text-foreground text-left">
                      {row.feature}
                    </th>
                    {COMPARISON_COLUMNS.map((column) => {
                      const value = row.tiers[column.tier as keyof typeof row.tiers] ?? false
                      if (typeof value === "boolean") {
                        return (
                          <td key={column.tier} className="px-6 py-4 text-center">
                            {value ? <Check className="w-5 h-5 text-primary mx-auto" /> : <X className="w-5 h-5 text-border mx-auto" />}
                          </td>
                        )
                      }
                      return (
                        <td key={column.tier} className="px-6 py-4 text-center text-foreground/70">
                          {value}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
      <section className="w-full py-20 px-4">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-4xl font-bold mb-12 text-center">Why premium plans pay for themselves</h2>
          <div className="space-y-6">
            {[
              {
                title: "Gaming community",
                benefit: "Events stay in sync even under peak load.",
                value: render("Pro ({{price}}) keeps response times near {{latency}} throughout tournaments.", {
                  price: formatPrice(MEMBERSHIP_TIERS.pro.monthlyPrice),
                }),
              },
              {
                title: "Study group",
                benefit: "Curated playlists and scheduling for collaborative sessions.",
                value: render("Starter ({{price}}) enables group-wide focus sessions with reliable queue management.", {
                  price: formatPrice(MEMBERSHIP_TIERS.starter.monthlyPrice),
                }),
              },
              {
                title: "Creator network",
                benefit: "Content insights and stream-ready automations for public shows.",
                value: render("Pro ({{price}}) includes analytics for every broadcast.", {
                  price: formatPrice(MEMBERSHIP_TIERS.pro.monthlyPrice),
                }),
              },
              {
                title: "Large organization",
                benefit: "Support requests answered first, plus enterprise telemetry for branded experiences.",
                value: render("Enterprise ({{price}}) adds concierge support. Contact us for details.", {
                  price: formatPrice(MEMBERSHIP_TIERS.enterprise.monthlyPrice),
                }),
              },
            ].map((card) => (
              <div key={card.title} className="rounded-lg border border-primary/30 bg-primary/5 p-6">
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <p className="font-semibold text-lg">{card.title}</p>
                    <span className="text-sm text-primary font-semibold">{card.value}</span>
                  </div>
                  <p className="text-foreground/70 text-sm">{card.benefit}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>





      <section className="w-full py-20 px-4">
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <h2 className="text-4xl font-bold">Ready to start?</h2>
          <p className="text-xl text-foreground/70">
            Add the bot for free, join a voice channel and type /play.
          </p>
          <a
            href={DISCORD_BOT_INVITE_URL}
            className="bg-primary text-primary-foreground hover:bg-primary/90 px-8 py-4 rounded-lg font-semibold transition-colors inline-flex items-center gap-2"
          >
            Add to Discord
          </a>
          <p className="text-sm text-foreground/60">
            Questions about plans, payment, or support?{" "}
            <Link href="/support-desk#faq" className="text-primary hover:underline underline-offset-2">
              Read the answers
            </Link>
          </p>
        </div>
      </section>

      <Footer />
    </div>
  )
}
