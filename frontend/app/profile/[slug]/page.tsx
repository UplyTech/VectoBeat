import type { ComponentType } from "react"
import { PageHeader } from "@/components/site/page-header"
import { getText } from "@/lib/ui-language-server"
import Link from "next/link"
import Image from "next/image"
import { notFound } from "next/navigation"
import ReactMarkdown from "react-markdown"
import { Link as LinkIcon } from "lucide-react"
import {
  SiDiscord,
  SiFaceit,
  SiGithub,
  SiGitlab,
  SiInstagram,
  SiSlack,
  SiSteam,
  SiTiktok,
  SiTwitch,
  SiX,
  SiYoutube,
} from "react-icons/si"
import { FaMicrosoft } from "react-icons/fa"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import {
  buildProfileAvatarUrl,
  buildProfilePageUrl,
  buildProfileSeoDescription,
  fetchPublicProfile,
  type LinkedAccount,
} from "./profile-utils"
import { RoleBadge } from "@/components/role-badge"
import DOMPurify from "isomorphic-dompurify"
import { profileAvatarPath } from "@/lib/avatar-proxy"

type InteractionCounter = {
  "@type": "InteractionCounter"
  interactionType: string
  userInteractionCount: number
}

const providerMap: Record<
  string,
  {
    label: string
    icon: ComponentType<{ className?: string }>
    baseUrl?: (handle: string) => string
  }
> = {
  youtube: {
    label: "YouTube",
    icon: SiYoutube,
    baseUrl: (handle) => `https://youtube.com/${handle.replace(/^@/, "")}`,
  },
  instagram: {
    label: "Instagram",
    icon: SiInstagram,
    baseUrl: (handle) => `https://instagram.com/${handle.replace(/^@/, "")}`,
  },
  x: {
    label: "X",
    icon: SiX,
    baseUrl: (handle) => `https://x.com/${handle.replace(/^@/, "")}`,
  },
  tiktok: {
    label: "TikTok",
    icon: SiTiktok,
    baseUrl: (handle) => `https://www.tiktok.com/@${handle.replace(/^@/, "")}`,
  },
  twitch: {
    label: "Twitch",
    icon: SiTwitch,
    baseUrl: (handle) => `https://twitch.tv/${handle.replace(/^@/, "")}`,
  },
  faceit: {
    label: "FACEIT",
    icon: SiFaceit,
    baseUrl: (handle) => `https://www.faceit.com/en/players/${handle}`,
  },
  steam: {
    label: "Steam",
    icon: SiSteam,
    baseUrl: (handle) => `https://steamcommunity.com/id/${handle}`,
  },
  github: {
    label: "GitHub",
    icon: SiGithub,
    baseUrl: (handle) => `https://github.com/${handle}`,
  },
  gitlab: {
    label: "GitLab",
    icon: SiGitlab,
    baseUrl: (handle) => `https://gitlab.com/${handle}`,
  },
  slack: {
    label: "Slack",
    icon: SiSlack,
  },
  microsoft: {
    label: "Microsoft",
    icon: FaMicrosoft,
  },
  discord_alt: {
    label: "Discord",
    icon: SiDiscord,
  },
}

const resolveAccountUrl = (account: LinkedAccount) => {
  const handle = (account.handle || "").trim()
  if (!handle) return null
  if (/^https?:\/\//i.test(handle)) {
    return handle
  }
  const config = providerMap[account.provider]
  if (config?.baseUrl) {
    return config.baseUrl(handle)
  }
  return null
}

/** Only http and https links from a profile become clickable. */
const safeUrl = (value?: string | null) => {
  try {
    const url = new URL(value ?? "")
    return ["http:", "https:"].includes(url.protocol) ? url : null
  } catch {
    return null
  }
}

export default async function PublicProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const [profile, text] = await Promise.all([fetchPublicProfile(slug), getText()])
  if (!profile) {
    notFound()
  }
  if ("restricted" in profile) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navigation />
        <PageHeader
          object="headphones"
          title={text({ en: "This profile is private.", de: "Dieses Profil ist privat." })}
          intro={text({ en: "Only the owner can open it. If you know each other, ask on Discord for a public link.", de: "Nur die Besitzerin oder der Besitzer kann es öffnen. Wenn ihr euch kennt, frag auf Discord nach einem öffentlichen Link." })}
          actions={<Link href="/" className="btn btn-flow">{text({ en: "To the home page", de: "Zur Startseite" })}</Link>}
        />
        <Footer />
      </div>
    )
  }

  const website = safeUrl(profile.website)
  const profileUrl = buildProfilePageUrl(profile.handle)

  const totalServers = profile.totalGuildCount ?? profile.membershipCount ?? 0
  const botInstallations = profile.botGuildCount ?? profile.activeGuildCount ?? 0
  const adminServers = profile.adminGuildCount ?? 0
  const activeGuilds: Array<{ id: string; name: string; hasBot?: boolean }> = Array.isArray(profile.activeGuilds)
    ? profile.activeGuilds
    : Array.isArray(profile.adminGuilds)
      ? profile.adminGuilds.filter((guild: { hasBot?: boolean }) => guild.hasBot)
      : []

  const stats = [
    { label: text({ en: "Servers with VectoBeat", de: "Server mit VectoBeat" }), value: botInstallations },
    { label: text({ en: "Servers in total", de: "Server insgesamt" }), value: totalServers },
    { label: text({ en: "Runs as admin", de: "Leitet als Admin" }), value: adminServers },
  ]
  const linkedAccounts: LinkedAccount[] = Array.isArray(profile.linkedAccounts) ? profile.linkedAccounts : []
  const linkedWithUrls = linkedAccounts
    .map((account) => ({ account, href: resolveAccountUrl(account) }))
    .filter((item) => Boolean(item.href)) as Array<{ account: LinkedAccount; href: string }>
  const seoDescription = buildProfileSeoDescription(profile)
  const interactionStatistic: InteractionCounter[] = [
    botInstallations
      ? {
          "@type": "InteractionCounter",
          interactionType: "https://schema.org/InstallAction",
          userInteractionCount: botInstallations,
        }
      : null,
    totalServers
      ? {
          "@type": "InteractionCounter",
          interactionType: "https://schema.org/JoinAction",
          userInteractionCount: totalServers,
        }
      : null,
  ].filter((stat): stat is InteractionCounter => Boolean(stat))
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.displayName,
    alternateName: `@${profile.handle}`,
    url: profileUrl,
    description: seoDescription,
    image: profile.avatarUrl ? buildProfileAvatarUrl(profile.handle) : undefined,
    jobTitle: profile.headline || undefined,
    homeLocation: profile.location ? { "@type": "Place", name: profile.location } : undefined,
    sameAs: linkedWithUrls.map(({ href }) => href),
    interactionStatistic,
  }

  // Sichere JSON-Daten vor XSS-Angriffen
  const safeJsonData = DOMPurify.sanitize(JSON.stringify(structuredData), {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
    KEEP_CONTENT: true
  })

  return (
    <div className="min-h-screen flex flex-col">
      <Navigation />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonData }}
        className="sr-only"
      />
      <main className="wrap flex-1 pb-24 pt-28 md:pt-36">
        <header className="flex flex-col gap-6 sm:flex-row sm:items-center sm:gap-8">
          <div className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-2xl bg-secondary font-display text-4xl font-extrabold text-secondary-foreground sm:size-36">
            {profile.avatarUrl ? (
              <Image src={profileAvatarPath(profile.handle)} alt="" width={144} height={144} className="size-full object-cover" unoptimized />
            ) : (
              (profile.displayName || "VB").slice(0, 2).toUpperCase()
            )}
          </div>
          <div className="min-w-0">
            <h1 className="break-words text-4xl font-extrabold sm:text-6xl">{profile.displayName}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-lg text-foreground/65">
              <span>@{profile.handle}</span>
              {profile.role && profile.role !== "member" && <RoleBadge role={profile.role} />}
              {profile.location && <span>{profile.location}</span>}
              {website && (
                <a href={website.href} target="_blank" rel="noreferrer nofollow" className="text-primary underline underline-offset-4">
                  {website.hostname}
                </a>
              )}
            </p>
            {profile.headline && <p className="mt-3 text-lg text-foreground/85 sm:text-xl">{profile.headline}</p>}
          </div>
        </header>

        <div className="mt-14 grid items-start gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
          <section>
            <h2 className="text-2xl font-extrabold sm:text-3xl">{text({ en: "About", de: "Über mich" })}</h2>
            {profile.bio ? (
              <div className="prose prose-lg prose-invert mt-4 max-w-[65ch] prose-a:text-primary">
                <ReactMarkdown>{profile.bio}</ReactMarkdown>
              </div>
            ) : (
              <p className="mt-4 text-lg text-foreground/65">{text({ en: "Nothing written here yet.", de: "Hier steht noch nichts." })}</p>
            )}
            {linkedWithUrls.length > 0 && (
              <ul className="mt-8 flex flex-wrap gap-3">
                {linkedWithUrls.map(({ account, href }) => {
                  const providerMeta = providerMap[account.provider]
                  const Icon = providerMeta?.icon ?? LinkIcon
                  return (
                    <li key={account.id}>
                      <a href={href} target="_blank" rel="noreferrer nofollow" className="btn btn-sm btn-line">
                        <Icon className="size-4" /> {providerMeta?.label ?? account.provider}
                      </a>
                    </li>
                  )
                })}
              </ul>
            )}
          </section>

          <section className="panel p-6">
            <h2 className="text-2xl font-extrabold">{text({ en: "On Discord", de: "Auf Discord" })}</h2>
            <dl className="mt-4 space-y-3">
              {stats.map((stat) => (
                <div key={stat.label} className="flex items-baseline justify-between gap-4">
                  <dt className="text-foreground/70">{stat.label}</dt>
                  <dd className="font-display text-2xl font-extrabold">{stat.value.toLocaleString(text.locale)}</dd>
                </div>
              ))}
            </dl>
            {activeGuilds.length > 0 && (
              <>
                <h3 className="mt-7 font-semibold">{text({ en: "VectoBeat plays here", de: "Hier spielt VectoBeat" })}</h3>
                <ul className="mt-2 space-y-1 text-foreground/75">
                  {activeGuilds.map((guild) => <li key={guild.id}>{guild.name}</li>)}
                </ul>
              </>
            )}
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
