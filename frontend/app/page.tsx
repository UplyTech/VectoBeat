export const dynamic = "force-dynamic"

import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import Link from "next/link"
import Script from "next/script"
import DiscordWidget from "@/components/discord-widget"
import { DISCORD_BOT_INVITE_URL } from "@/lib/config"
import { HomeMetricsPanel } from "@/components/home-metrics"
import { fetchHomeMetrics } from "@/lib/fetch-home-metrics"
import { formatCountWithPlus } from "@/lib/format-number"
import { Music, Zap, Radio, BarChart3, Users, Shield, AlertCircle, TrendingUp, GitBranch, Clock, Lock } from "lucide-react"
import { buildPageMetadata } from "@/lib/seo"

const formatTemplate = (template?: string, vars: Record<string, string | number> = {}) => {
  if (!template) return ""
  return Object.entries(vars).reduce(
    (text, [token, value]) => text.replaceAll(`{{${token}}}`, String(value)),
    template,
  )
}

export const metadata = buildPageMetadata({
  title: "VectoBeat | Discord Music Bot with Premium Audio & Analytics",
  description:
    "Stream high-fidelity music on Discord with VectoBeat. Premium audio, smart automation, telemetry, and control panel insights built for growing communities.",
  path: "/",
  keywords: [
    "discord music bot",
    "premium discord bot",
    "lavalink v4",
    "discord audio streaming",
    "discord analytics",
    "discord automation",
    "vectobeat",
    "24/7 discord radio",
    "discord playback automation",
    "discord bot observability",
    "discord music analytics",
  ],
  image: {
    url: "/logo.png",
    width: 1200,
    height: 630,
    alt: "VectoBeat Discord music bot dashboard preview",
  },
})

export default async function Home() {
  const metrics = await fetchHomeMetrics()
  const filteredStats =
    metrics && Array.isArray(metrics.stats)
      ? metrics.stats.filter((stat) => stat.label !== "Commands Executed" && stat.label !== "Streams Processed")
      : []
  const filteredMetrics = metrics ? { ...metrics, stats: filteredStats } : null

  const serverCountDisplay = formatCountWithPlus(metrics?.totals.serverCount)
  const userCountDisplay = formatCountWithPlus(metrics?.totals.activeUsers)
  const streamsDisplay = formatCountWithPlus(metrics?.totals.totalStreams)
  const responseTimeValue = metrics?.totals.responseTimeMs
  const avgResponse =
    typeof responseTimeValue === "number" && Number.isFinite(responseTimeValue)
      ? `${Math.max(Math.round(responseTimeValue), 0)}ms`
      : "0ms"
  const uptimeValue = metrics?.totals.uptimeLabel ?? "0%"

  const templateVars = {
    servers: serverCountDisplay,
    listeners: userCountDisplay,
    streams: streamsDisplay,
    latency: avgResponse,
    uptime: uptimeValue,
    guilds: serverCountDisplay,
    serverMembers: userCountDisplay,
  }

  const render = (template?: string, extraVars: Record<string, string | number> = {}) =>
    formatTemplate(template, { ...templateVars, ...extraVars })

  const serverCountValue = typeof metrics?.totals.serverCount === "number" ? metrics.totals.serverCount : 0
  const activeListenersValue = typeof metrics?.totals.activeUsers === "number" ? metrics.totals.activeUsers : 0
  const totalStreamsValue = typeof metrics?.totals.totalStreams === "number" ? metrics.totals.totalStreams : 0

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "Organization",
      name: "VectoBeat",
      url: "https://vectobeat.uplytech.de/",
      logo: "https://vectobeat.uplytech.de/logo.png",
      sameAs: [
        "https://twitter.com/vectobeat",
        "https://github.com/UplyTech/VectoBeat",
        "https://discord.gg/RkZWWHW9hk",
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      url: "https://vectobeat.uplytech.de/",
      name: "VectoBeat Discord Music Bot",
      potentialAction: {
        "@type": "SearchAction",
        target: "https://vectobeat.uplytech.de/search?q={search_term_string}",
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "VectoBeat Discord Music Bot",
      operatingSystem: "Discord",
      applicationCategory: "MultimediaApplication",
      audience: {
        "@type": "Audience",
        audienceType: "Discord communities, creators, education servers",
      },
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "EUR",
        url: "https://vectobeat.uplytech.de/pricing",
      },
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: "4.9",
        ratingCount: Math.max(serverCountValue || 0, 120),
      },
      interactionStatistic: [
        {
          "@type": "InteractionCounter",
          interactionType: "https://schema.org/ListenAction",
          userInteractionCount: totalStreamsValue || 0,
        },
        {
          "@type": "InteractionCounter",
          interactionType: "https://schema.org/InstallAction",
          userInteractionCount: activeListenersValue || 0,
        },
      ],
    },
  ]


  return (
    <>
      <Script id="vectobeat-home-schema" type="application/ld+json" strategy="afterInteractive">
        {JSON.stringify(structuredData)}
      </Script>
      <div className="min-h-screen bg-background overflow-x-hidden">
        <Navigation />
        <main>

        <section
          className="relative w-full px-4 overflow-hidden pt-32 pb-20"
          aria-labelledby="vectobeat-hero-heading"
        >
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute -top-10 left-1/2 -translate-x-1/2 w-2xl h-168 bg-primary/25 rounded-full blur-[160px] opacity-50 animate-hero-glow" />
            <div className="absolute bottom-0 left-6 w-72 h-72 bg-secondary/30 rounded-full blur-[120px] opacity-40 animate-hero-glow animation-delay-2000" />
            <div className="absolute top-16 right-0 w-64 h-64 bg-green-500/10 rounded-full blur-[140px] opacity-30 animate-hero-glow animation-delay-1000" />
          </div>

          <div className="relative max-w-6xl mx-auto text-center">
            <div className="mb-8 inline-flex items-center gap-2 px-4 py-2 bg-primary/10 border border-primary/20 rounded-full animate-fade-in">
              <span className="w-2 h-2 bg-primary rounded-full animate-pulse" />
              <span className="text-sm font-medium text-primary">Live telemetry</span>
            </div>

            <h1
              id="vectobeat-hero-heading"
              className="text-5xl md:text-6xl font-bold mb-6 text-balance animate-fade-in-up"
            >
              VectoBeat: Enterprise Discord music bot for hi-fi streaming &amp; automation
            </h1>

            <p className="text-xl text-foreground/70 mb-6 max-w-3xl mx-auto text-pretty animate-fade-in-up animation-delay-200">
              Lossless playback, analytics, and safety tooling for Discord communities of every size.
            </p>

            <p className="text-sm text-foreground/50 mb-12 max-w-2xl mx-auto animate-fade-in-up animation-delay-400">
              {render(
                "Live from the bot: {{uptime}} uptime and {{latency}} response time.",
              )}
            </p>

            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16 animate-fade-in-up animation-delay-400">
              <a
                href={DISCORD_BOT_INVITE_URL}
                className="bg-primary text-primary-foreground hover:bg-primary/90 px-8 py-4 rounded-lg font-semibold transition-colors inline-flex items-center justify-center gap-2 from-primary via-primary to-secondary">
                <Music className="w-5 h-5" />
                Add to Discord
              </a>
              <Link
                href="/pricing"
                className="border border-primary/30 text-primary hover:bg-primary/10 px-8 py-4 rounded-lg font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                View pricing
                <Zap className="w-5 h-5" />
              </Link>
            </div>
          </div>
        </section>


        <section className="w-full px-4 border-y border-border py-20">
          <div className="max-w-6xl mx-auto mb-6">
            <h2 className="text-2xl font-bold">Live telemetry overview</h2>
            <p className="text-sm text-foreground/60">These numbers come straight from the running bot.</p>
          </div>
          {filteredMetrics ? (
            <HomeMetricsPanel initialMetrics={filteredMetrics} />
          ) : (
            <p className="text-center text-sm text-foreground/60">
              Live metrics are temporarily unavailable. Please check back soon.
            </p>
          )}
        </section>

        <section className="w-full px-4 bg-card/20 border-y border-border py-20">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-2">
                <h2 className="text-4xl font-bold mb-4">Join the VectoBeat community</h2>
                <p className="text-foreground/70 mb-6">
                  Connect with thousands of server admins, get support, share tips, and stay updated with the latest news about
                  VectoBeat.
                </p>
                <div className="space-y-2 text-sm text-foreground/70 mb-6">
                  <div className="flex items-center gap-2">
                    <span className="text-primary font-semibold">✓</span>
                    <span>Real-time help from the core team</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-primary font-semibold">✓</span>
                    <span>Feature announcements and release updates</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-primary font-semibold">✓</span>
                    <span>Tips, best practices, and setup guides</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-primary font-semibold">✓</span>
                    <span>Community events, contests, and showcases</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-primary font-semibold">✓</span>
                    <span>Direct feedback channel for roadmap input</span>
                  </div>
                </div>
              </div>
              <div className="self-center">
                <DiscordWidget />
              </div>
            </div>
          </div>
        </section>

        <section className="w-full py-20 px-4">
          <div className="max-w-6xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-4xl font-bold mb-4">Why choose VectoBeat?</h2>
              <p className="text-xl text-foreground/70">
                Built for communities that demand reliability, performance, and advanced features. No compromises.
              </p>
            </div>

            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="rounded-lg border border-border/50 bg-card/30 p-6 hover:bg-card/50 hover:border-primary/30 transition-all duration-300 transform hover:-translate-y-2 group">
                <div className="mb-4 inline-flex p-3 bg-primary/10 rounded-lg group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
                  <Zap className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Lightning performance</h3>
                <p className="text-foreground/70 text-sm leading-relaxed">
                  {render("Commands respond in {{latency}} on tuned Lavalink clusters.")}
                </p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6 hover:bg-card/50 hover:border-primary/30 transition-all duration-300 transform hover:-translate-y-2 group">
                <div className="mb-4 inline-flex p-3 bg-primary/10 rounded-lg group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
                  <BarChart3 className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Real-time analytics</h3>
                <p className="text-foreground/70 text-sm leading-relaxed">
                  Follow playback events as they happen, with privacy-first telemetry.
                </p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6 hover:bg-card/50 hover:border-primary/30 transition-all duration-300 transform hover:-translate-y-2 group">
                <div className="mb-4 inline-flex p-3 bg-primary/10 rounded-lg group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
                  <TrendingUp className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Operational insights</h3>
                <p className="text-foreground/70 text-sm leading-relaxed">
                  Queue health, incidents, uptime and maintenance notices in one place.
                </p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6 hover:bg-card/50 hover:border-primary/30 transition-all duration-300 transform hover:-translate-y-2 group">
                <div className="mb-4 inline-flex p-3 bg-primary/10 rounded-lg group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Community focused</h3>
                <p className="text-foreground/70 text-sm leading-relaxed">
                  Collaborative queues, shared playlists, and voting tools keep every member involved.
                </p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6 hover:bg-card/50 hover:border-primary/30 transition-all duration-300 transform hover:-translate-y-2 group">
                <div className="mb-4 inline-flex p-3 bg-primary/10 rounded-lg group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
                  <Shield className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Enterprise security</h3>
                <p className="text-foreground/70 text-sm leading-relaxed">
                  GDPR-compliant processing, encryption, and audit-ready controls protect your community data.
                </p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6 hover:bg-card/50 hover:border-primary/30 transition-all duration-300 transform hover:-translate-y-2 group">
                <div className="mb-4 inline-flex p-3 bg-primary/10 rounded-lg group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
                  <Radio className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Global scale</h3>
                <p className="text-foreground/70 text-sm leading-relaxed">
                  Multi-region routing keeps latency low and grows with your servers.
                </p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6 hover:bg-card/50 hover:border-primary/30 transition-all duration-300 transform hover:-translate-y-2 group">
                <div className="mb-4 inline-flex p-3 bg-primary/10 rounded-lg group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
                  <Clock className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Support Desk</h3>
                <p className="text-foreground/70 text-sm leading-relaxed">
                  We usually reply within 2 working days; requests about paid plans are answered first.
                </p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6 hover:bg-card/50 hover:border-primary/30 transition-all duration-300 transform hover:-translate-y-2 group">
                <div className="mb-4 inline-flex p-3 bg-primary/10 rounded-lg group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
                  <GitBranch className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Forum & roadmap</h3>
                <p className="text-foreground/70 text-sm leading-relaxed">
                  Curated forum access and transparent roadmaps keep moderators ahead of releases.
                </p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6 hover:bg-card/50 hover:border-primary/30 transition-all duration-300 transform hover:-translate-y-2 group">
                <div className="mb-4 inline-flex p-3 bg-primary/10 rounded-lg group-hover:bg-primary/20 group-hover:scale-110 transition-all duration-300">
                  <Lock className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Role-safe controls</h3>
                <p className="text-foreground/70 text-sm leading-relaxed">
                  Granular permissions ensure only trusted DJs or staff can change automation settings.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="w-full py-20 px-4">
          <div className="max-w-6xl mx-auto text-center mb-10">
            <h2 className="text-4xl font-bold mb-4">Flexible plans for every community</h2>
            <p className="text-xl text-foreground/70">Start free and upgrade as you grow. Paid plans start at €6.99 a month and can be cancelled anytime.</p>
          </div>
          <div className="max-w-6xl mx-auto">
            <div className="text-center">
              <Link
                href="/pricing"
                className="border border-primary/30 text-primary hover:bg-primary/10 px-8 py-4 rounded-lg font-semibold transition-colors inline-flex items-center gap-2"
              >
                Compare all plans
                <Zap className="w-5 h-5" />
              </Link>
            </div>
          </div>
        </section>




        <section className="w-full py-20 px-4 bg-card/30 border-y border-border overflow-x-hidden">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-4xl font-bold mb-12 text-center">
              Loved by server communities
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-6 hover:bg-primary/10 transition-all duration-300">
                <div className="flex gap-1 mb-4">
                  {[...Array(5)].map((_, starIndex) => (
                    <span key={starIndex} className="text-primary text-lg">
                      ★
                    </span>
                  ))}
                </div>
                <p className="text-foreground/80 mb-4 italic">
                  &ldquo;VectoBeat keeps our tournament broadcasts smooth—no lag, no downtime, and analytics that prove it.&rdquo;
                </p>
                <div>
                  <p className="font-semibold text-primary">Esports lead</p>
                  <p className="text-sm text-foreground/60">Weekly tournament</p>
                </div>
              </div>
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-6 hover:bg-primary/10 transition-all duration-300">
                <div className="flex gap-1 mb-4">
                  {[...Array(5)].map((_, starIndex) => (
                    <span key={starIndex} className="text-primary text-lg">
                      ★
                    </span>
                  ))}
                </div>
                <p className="text-foreground/80 mb-4 italic">
                  &ldquo;The live uptime telemetry gave us confidence to make VectoBeat the official music bot for our
                  organization.&rdquo;
                </p>
                <div>
                  <p className="font-semibold text-primary">Server owner</p>
                  <p className="text-sm text-foreground/60">Community network</p>
                </div>
              </div>
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-6 hover:bg-primary/10 transition-all duration-300">
                <div className="flex gap-1 mb-4">
                  {[...Array(5)].map((_, starIndex) => (
                    <span key={starIndex} className="text-primary text-lg">
                      ★
                    </span>
                  ))}
                </div>
                <p className="text-foreground/80 mb-4 italic">
                  &ldquo;Support helped us wire custom automations in days instead of weeks.&rdquo;
                </p>
                <div>
                  <p className="font-semibold text-primary">Technical lead</p>
                  <p className="text-sm text-foreground/60">Professional server</p>
                </div>
              </div>
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-6 hover:bg-primary/10 transition-all duration-300">
                <div className="flex gap-1 mb-4">
                  {[...Array(5)].map((_, starIndex) => (
                    <span key={starIndex} className="text-primary text-lg">
                      ★
                    </span>
                  ))}
                </div>
                <p className="text-foreground/80 mb-4 italic">
                  &ldquo;Setup was incredibly easy. Within minutes we had professional-grade streaming running.&rdquo;
                </p>
                <div>
                  <p className="font-semibold text-primary">New server admin</p>
                  <p className="text-sm text-foreground/60">Growing community</p>
                </div>
              </div>
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-6 hover:bg-primary/10 transition-all duration-300">
                <div className="flex gap-1 mb-4">
                  {[...Array(5)].map((_, starIndex) => (
                    <span key={starIndex} className="text-primary text-lg">
                      ★
                    </span>
                  ))}
                </div>
                <p className="text-foreground/80 mb-4 italic">
                  &ldquo;Multi-source support means we never run out of music, and streaming is copyright-safe.&rdquo;
                </p>
                <div>
                  <p className="font-semibold text-primary">Content creator</p>
                  <p className="text-sm text-foreground/60">Streaming community</p>
                </div>
              </div>
            </div>
          </div>
        </section>




        <section className="w-full py-20 px-4 bg-card/30 border-y border-border overflow-x-hidden">
          <div className="max-w-6xl mx-auto">
            <h2 className="text-4xl font-bold mb-12 text-center">Get started in minutes</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-12">
              <div className="relative text-center px-2">
                <div className="mb-4 mx-auto w-16 h-16 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center text-2xl font-bold text-primary shrink-0">
                  1
                </div>
                <div className="flex justify-center mb-3">
                  <Music className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Add bot</h3>
                <p className="text-foreground/60 text-xs md:text-sm mb-2">One-click OAuth integration with Discord.</p>
                <p className="text-xs text-primary font-semibold">30s</p>
                <div className="hidden lg:block absolute top-8 left-[60%] w-[calc(40%-12px)] h-0.5 bg-linear-to-r from-primary/50 to-transparent" />
              </div>
              <div className="relative text-center px-2">
                <div className="mb-4 mx-auto w-16 h-16 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center text-2xl font-bold text-primary shrink-0">
                  2
                </div>
                <div className="flex justify-center mb-3">
                  <Lock className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Permissions</h3>
                <p className="text-foreground/60 text-xs md:text-sm mb-2">Automatic permission setup and validation.</p>
                <p className="text-xs text-primary font-semibold">30s</p>
                <div className="hidden lg:block absolute top-8 left-[60%] w-[calc(40%-12px)] h-0.5 bg-linear-to-r from-primary/50 to-transparent" />
              </div>
              <div className="relative text-center px-2">
                <div className="mb-4 mx-auto w-16 h-16 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center text-2xl font-bold text-primary shrink-0">
                  3
                </div>
                <div className="flex justify-center mb-3">
                  <BarChart3 className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Configure</h3>
                <p className="text-foreground/60 text-xs md:text-sm mb-2">Customize settings for your server needs.</p>
                <p className="text-xs text-primary font-semibold">2 min</p>
                <div className="hidden lg:block absolute top-8 left-[60%] w-[calc(40%-12px)] h-0.5 bg-linear-to-r from-primary/50 to-transparent" />
              </div>
              <div className="relative text-center px-2">
                <div className="mb-4 mx-auto w-16 h-16 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center text-2xl font-bold text-primary shrink-0">
                  4
                </div>
                <div className="flex justify-center mb-3">
                  <Zap className="w-6 h-6 text-primary" />
                </div>
                <h3 className="text-lg font-semibold mb-2">Play</h3>
                <p className="text-foreground/60 text-xs md:text-sm mb-2">Start enjoying music instantly with commands.</p>
                <p className="text-xs text-primary font-semibold">Immediate</p>
              </div>
            </div>
          </div>
        </section>


        <section className="w-full py-20 px-4">
          <div className="max-w-4xl mx-auto text-center">
            <h2 className="text-4xl font-bold mb-6 animate-fade-in-up">
              Ready to bring professional music automation to your Discord?
            </h2>
            <p className="text-xl text-foreground/70 mb-8 animate-fade-in-up animation-delay-200">
              Add the bot for free, join a voice channel and type /play.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <a
                href={DISCORD_BOT_INVITE_URL}
                className="bg-primary text-primary-foreground hover:bg-primary/90 px-8 py-4 rounded-lg font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                <Music className="w-5 h-5" />
                Add to Discord
              </a>
              <Link
                href="/pricing"
                className="border border-primary/30 text-primary hover:bg-primary/10 px-8 py-4 rounded-lg font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                Compare pricing
                <Zap className="w-5 h-5" />
              </Link>
              <Link
                href="/features"
                className="border border-primary/30 text-primary hover:bg-primary/10 px-8 py-4 rounded-lg font-semibold transition-colors inline-flex items-center justify-center gap-2"
              >
                Explore features
                <Zap className="w-5 h-5" />
              </Link>
            </div>
            <p className="text-foreground/60 text-sm">No setup fees. Cancel anytime inside the Control Panel.</p>
          </div>
        </section>

        </main>
        <Footer />
      </div>
    </>
  )
}
