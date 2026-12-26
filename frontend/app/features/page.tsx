export const dynamic = "force-dynamic"

import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import { DISCORD_BOT_INVITE_URL } from "@/lib/config"
import Script from "next/script"
import {
  Settings,
  Volume2,
  Radio,
  Share2,
  AudioWaveform as Waveform2,
  Layers,
  Shield,
  GitBranch,
  Gauge,
  Check,
  X,
  ArrowRight,
} from "lucide-react"
import Link from "next/link"
import { buildPageMetadata, siteUrl } from "@/lib/seo"

export const metadata = buildPageMetadata({
  title: "Features | VectoBeat Discord Music Bot & Automation",
  description:
    "Explore VectoBeat capabilities: premium audio streaming, smart queue automation, telemetry, analytics, and secure control panel for Discord servers.",
  path: "/features",
  keywords: ["vectobeat features", "discord bot features", "discord automation", "discord analytics", "lavalink v4"],
})
import { fetchHomeMetrics } from "@/lib/fetch-home-metrics"
import { formatCountWithPlus } from "@/lib/format-number"
import { getBotCommands } from "@/lib/commands"
import { MEMBERSHIP_TIERS } from "@/lib/memberships"

const formatTemplate = (template?: string, vars: Record<string, string | number> = {}) => {
  if (!template) return ""
  return Object.entries(vars).reduce(
    (text, [token, value]) => text.replaceAll(`{{${token}}}`, String(value)),
    template,
  )
}

export default async function FeaturesPage() {
  const metrics = await fetchHomeMetrics()
  const botCommands = await getBotCommands()

  const serverCountDisplay = formatCountWithPlus(metrics?.totals.serverCount)
  const serverCountValue = typeof metrics?.totals.serverCount === "number" ? metrics.totals.serverCount : 0
  const userCountDisplay = formatCountWithPlus(metrics?.totals.activeUsers)
  const streamsDisplay = formatCountWithPlus(metrics?.totals.totalStreams)
  const totalStreamsValue = typeof metrics?.totals.totalStreams === "number" ? metrics.totals.totalStreams : 0
  const uptimeValue = metrics?.totals.uptimeLabel ?? "0%"
  const responseTimeValue = metrics?.totals.responseTimeMs
  const avgResponse =
    typeof responseTimeValue === "number" && Number.isFinite(responseTimeValue)
      ? `${Math.max(Math.round(responseTimeValue), 0)}ms`
      : "0ms"
  const commandsCount = botCommands.reduce((sum, group) => sum + group.commands.length, 0)

  const templateVars = {
    servers: serverCountDisplay,
    listeners: userCountDisplay,
    streams: streamsDisplay,
    uptime: uptimeValue,
    latency: avgResponse,
    commands: commandsCount,
  }

  const render = (template?: string, extraVars?: Record<string, string | number>) =>
    formatTemplate(template, { ...templateVars, ...extraVars })

  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: "VectoBeat Discord Bot Features",
      description:
        "Deep dive into VectoBeat features for hi-fi Discord streaming, automation, telemetry, and security. Explore how operators keep broadcasts resilient.",
      url: `${siteUrl}/features`,
      inLanguage: "en",
    },
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "VectoBeat",
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Discord",
      aggregateRating: {
        "@type": "AggregateRating",
        ratingValue: "4.9",
        ratingCount: Math.max(serverCountValue, 120),
      },
      interactionStatistic: [
        {
          "@type": "InteractionCounter",
          interactionType: "https://schema.org/ListenAction",
          userInteractionCount: totalStreamsValue,
        },
      ],
      offers: {
        "@type": "Offer",
        price: "0",
        priceCurrency: "EUR",
        url: `${siteUrl}/pricing`,
      },
    },
  ]

  const integrationHighlights = [
    {
      heading: "From Discord to the Control Panel",
      detail:
        "Every request is verified with Discord's Ed25519 signature before a user reaches the dashboard with a single tap.",
      link: { href: "/developer", label: "Developer docs" },
    },
    {
      heading: "Bot Usage API",
      detail:
        "Counters for commands, streams, and incidents are available at /api/bot/usage and survive redeploys.",
      link: { href: "/developer", label: "REST reference" },
    },
    {
      heading: "Forum + plan-aware controls",
      detail:
        "Admins and operators moderate threads while Pro+ members write playbooks. Guests read along.",
      link: { href: "/forum", label: "Visit the community" },
    },
  ]

  return (
    <div className="min-h-screen bg-background">
      <Script id="vectobeat-features-schema" type="application/ld+json" strategy="afterInteractive">
        {JSON.stringify(structuredData)}
      </Script>
      <Navigation />

      <section className="w-full px-4 border-b border-border bg-card/20 pt-32 pb-20" data-animate-on-scroll="off">
        <div className="max-w-6xl mx-auto text-center">
          <h1 className="text-5xl md:text-6xl font-bold mb-6">Every feature is built for production</h1>
          <p className="text-xl text-foreground/70 max-w-3xl mx-auto">
            From hi-fi playback to incident response, VectoBeat ships the tooling serious communities rely on. Right now the bot
            runs with {uptimeValue} uptime and answers in {avgResponse}.
          </p>
          <div className="mt-8 flex flex-col sm:flex-row gap-4 justify-center">
            <Link
              href="/pricing"
              className="bg-primary text-primary-foreground hover:bg-primary/90 px-6 py-3 rounded-lg font-semibold transition-colors inline-flex items-center justify-center"
            >
              Compare plans
            </Link>
            <Link
              href="/support-desk"
              className="border border-primary/30 text-primary hover:bg-primary/10 px-6 py-3 rounded-lg font-semibold transition-colors inline-flex items-center justify-center"
            >
              Talk to support
            </Link>
          </div>
        </div>
      </section>



      <section className="w-full px-4 border-b border-border bg-card/10 py-20" data-animate-on-scroll="off">
        <div className="max-w-6xl mx-auto">
          <div className="text-center mb-10">
            <p className="text-xs uppercase tracking-[0.3em] text-primary/70">Integrations &amp; APIs</p>
            <h2 className="text-4xl font-bold mt-2 mb-3">Connected to every workflow</h2>
            <p className="text-foreground/70 max-w-3xl mx-auto">
              Every feature is backed by endpoints and logging, so you can connect your own automation.
            </p>
          </div>
          <div className="grid gap-6 md:grid-cols-3">
            {integrationHighlights.map((highlight) => (
              <div key={highlight.heading} className="rounded-lg border border-border/50 bg-background/60 p-6 flex flex-col gap-4">
                <div>
                  <h3 className="text-lg font-semibold text-foreground">{highlight.heading}</h3>
                  <p className="text-sm text-foreground/70 mt-2">{highlight.detail}</p>
                </div>
                <Link href={highlight.link.href} className="text-sm font-semibold text-primary hover:text-primary/80 inline-flex items-center gap-1">
                  {highlight.link.label} <ArrowRight size={16} />
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="w-full py-20 px-4" data-animate-on-scroll="off">
        <div className="max-w-6xl mx-auto space-y-20">
          <div className="space-y-8">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-primary/70">01</p>
              <h2 className="text-4xl font-bold mt-2 mb-3">Audio experience</h2>
              <p className="text-foreground/70">Hi-fi playback with intelligent failover so your sound never cracks.</p>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="rounded-lg border border-border/50 bg-card/30 p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-3 rounded-xl bg-primary/10 text-primary">
                    <Waveform2 className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold">Hi-fi presets</h3>
                </div>
                <p className="text-sm text-foreground/70">Choose FLAC, AAC, or Opus with adaptive buffering.</p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-3 rounded-xl bg-primary/10 text-primary">
                    <Volume2 className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold">Smart leveling</h3>
                </div>
                <p className="text-sm text-foreground/70">Normalize volume across every source automatically.</p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-3 rounded-xl bg-primary/10 text-primary">
                    <Radio className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold">Multi-source routing</h3>
                </div>
                <p className="text-sm text-foreground/70">Fallback between YouTube, Spotify, and SoundCloud instantly.</p>
              </div>
            </div>
          </div>

          <div className="space-y-8">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-primary/70">02</p>
              <h2 className="text-4xl font-bold mt-2 mb-3">Reliability &amp; automation</h2>
              <p className="text-foreground/70">Operators get the tooling they need to run broadcasts like a production studio.</p>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="rounded-lg border border-border/50 bg-card/30 p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-3 rounded-xl bg-primary/10 text-primary">
                    <Settings className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold">Playbook builder</h3>
                </div>
                <p className="text-sm text-foreground/70">Trigger commands based on roles, schedules, or webhooks, with machine learning-based recommendations.</p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-3 rounded-xl bg-primary/10 text-primary">
                    <Layers className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold">Shard orchestration</h3>
                </div>
                <p className="text-sm text-foreground/70">Scale across clusters with Redis-backed queue mirroring.</p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-3 rounded-xl bg-primary/10 text-primary">
                    <Gauge className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold">Telemetry budgets</h3>
                </div>
                <p className="text-sm text-foreground/70">Set latency budgets and get paged when shards drift.</p>
              </div>
            </div>
          </div>

  <div className="space-y-8">
            <div>
              <p className="text-xs uppercase tracking-[0.3em] text-primary/70">03</p>
              <h2 className="text-4xl font-bold mt-2 mb-3">Security &amp; collaboration</h2>
              <p className="text-foreground/70">Granular access controls with the context your team needs to move fast.</p>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="rounded-lg border border-border/50 bg-card/30 p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-3 rounded-xl bg-primary/10 text-primary">
                    <Shield className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold">Scoped roles</h3>
                </div>
                <p className="text-sm text-foreground/70">Per-command permissions with audit logs and session tracing.</p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-3 rounded-xl bg-primary/10 text-primary">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold">Shared playlists</h3>
                </div>
                <p className="text-sm text-foreground/70">Crowdsource queues with voting, veto, and tiered limits.</p>
              </div>
              <div className="rounded-lg border border-border/50 bg-card/30 p-6">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-3 rounded-xl bg-primary/10 text-primary">
                    <GitBranch className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-semibold">Developer hooks</h3>
                </div>
                <p className="text-sm text-foreground/70">Typed webhooks and REST APIs for custom dashboards.</p>
              </div>
            </div>
          </div>
        </div>
      </section>



      <section className="w-full py-20 px-4" data-animate-on-scroll="off">
        <div className="max-w-6xl mx-auto grid gap-8 md:grid-cols-[1.2fr_0.8fr] items-center">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-primary/70 mb-3">Community forum</p>
            <h2 className="text-4xl font-bold mb-4">A home for operators &amp; creators</h2>
            <p className="text-foreground/70 text-lg leading-relaxed">
              Follow releases, swap automation recipes, and talk directly with the VectoBeat team. Everyone can read, Pro+ members
              can post.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 mt-6">
              <Link
                href="/forum"
                className="bg-primary text-primary-foreground hover:bg-primary/90 px-6 py-3 rounded-lg font-semibold transition-colors inline-flex items-center justify-center"
              >
                Open the forum
              </Link>
              <Link
                href="/roadmap"
                className="border border-primary/30 text-primary hover:bg-primary/10 px-6 py-3 rounded-lg font-semibold transition-colors inline-flex items-center justify-center"
              >
                View the roadmap
              </Link>
            </div>
          </div>
          <div className="rounded-lg border border-border/50 bg-background/60 p-6 space-y-3 text-sm text-foreground/70">
            <p className="font-semibold text-foreground">Community forum</p>
            <ul className="space-y-2">
              {[
                "Topics for automation, playbooks, reliability, and releases.",
                "Read access for everyone, posting for Pro+ members and the team.",
                "Moderated threads with fixes from the VectoBeat team.",
              ].map((item, index) => (
                <li key={`${item}-${index}`}>• {item}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="w-full py-20 px-4 bg-card/20 border-y border-border" data-animate-on-scroll="off">
        <div className="max-w-6xl mx-auto text-center">
          <h2 className="text-4xl font-bold mb-4">{commandsCount > 0 ? `${commandsCount} commands` : "Commands"}</h2>
          <p className="text-xl text-foreground/70 mb-8">
            Type a slash in Discord and pick one. The full list has a description for each command.
          </p>
          <Link
            href="/commands"
            className="border border-primary/30 text-primary hover:bg-primary/10 px-8 py-4 rounded-lg font-semibold transition-colors inline-flex items-center gap-2"
          >
            Browse commands
          </Link>
        </div>
      </section>

      <section className="w-full py-20 px-4" data-animate-on-scroll="off">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl font-bold mb-6">Experience the entire feature set today</h2>
          <p className="text-xl text-foreground/70 mb-8">
            Add VectoBeat to your Discord server and unlock telemetry-driven music automation.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <a
              href={DISCORD_BOT_INVITE_URL}
              className="bg-primary text-primary-foreground hover:bg-primary/90 px-8 py-4 rounded-lg font-semibold transition-colors inline-flex items-center gap-2"
            >
              Add to Discord
              <ArrowRight size={20} />
            </a>
            <Link
              href="/pricing"
              className="border border-primary/30 text-primary hover:bg-primary/10 px-8 py-4 rounded-lg font-semibold transition-colors inline-flex items-center gap-2"
            >
              Explore pricing
              <ArrowRight size={20} />
            </Link>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  )
}
