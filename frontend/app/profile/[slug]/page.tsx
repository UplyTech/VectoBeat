import type { ComponentType, ReactNode } from "react"
import { PageHeader } from "@/components/site/page-header"
import { CoverArt } from "@/components/community/cover-art"
import { Emblem } from "@/components/community/emblem"
import { FriendButton } from "@/components/community/friend-button"
import { Shelf } from "@/components/community/shelf"
import { CATEGORIES, findAchievement, LEVELS, metalOf } from "@/lib/community/achievements"
import { orEmpty } from "@/lib/community/core"
import { profilePage } from "@/lib/community/profile-page"
import { COLOURS, type SectionId } from "@/lib/community/profile-words"
import { getViewer } from "@/lib/community/viewer"
import { getAccountProfileSettings } from "@/lib/db"
import { jsonLd } from "@/lib/json-ld"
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
  SiSteam,
  SiTiktok,
  SiTwitch,
  SiX,
  SiYoutube,
} from "react-icons/si"
import { FaMicrosoft, FaSlack } from "react-icons/fa"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import {
  buildProfileAvatarUrl,
  buildProfilePageUrl,
  buildProfileSeoDescription,
  type LinkedAccount,
} from "./profile-utils"
import { RoleBadge } from "@/components/role-badge"
import { profileAvatarPath } from "@/lib/avatar-proxy"

export { generateMetadata } from "./metadata"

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
    icon: FaSlack,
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
  const slug = decodeURIComponent((await params).slug)
  const [page, text, viewer] = await Promise.all([orEmpty(profilePage(slug), null), getText(), getViewer()])
  const ownHandle = viewer ? (await getAccountProfileSettings(viewer.id)).handle : null
  // Nobody else learns that a hidden profile exists.
  if (!page || (page.hidden && ownHandle !== slug)) notFound()
  if (page.hidden) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navigation />
        <PageHeader
          object="headphones"
          title={text({ en: "Your profile is hidden.", de: "Dein Profil ist versteckt." })}
          intro={text({ en: "It is yours. For everybody else there is nothing here.", de: "Es ist deins. Für alle anderen gibt es hier nichts." })}
          actions={<Link href="/profile/edit" className="btn btn-flow">{text({ en: "Edit or show it", de: "Bearbeiten oder zeigen" })}</Link>}
        />
        <Footer />
      </div>
    )
  }

  const { profile, design, unlocked } = page
  const colour = COLOURS[design.colour].value
  const website = safeUrl(profile.website)
  const linked = (profile.linkedAccounts as LinkedAccount[]).flatMap((account) => {
    const href = resolveAccountUrl(account)
    return href ? [{ account, href }] : []
  })
  const heading = (words: string) => <h2 className="mb-7 text-3xl font-extrabold sm:text-4xl">{words}</h2>

  const sections: Record<SectionId, ReactNode> = {
    shelf: design.shelf.length > 0 && <>{heading(text({ en: "Record shelf", de: "Plattenregal" }))}<Shelf songs={design.shelf} record={design.record} /></>,
    badges: unlocked.length > 0 && (
      <>
        {heading(text({ en: "Achievements", de: "Erfolge" }))}
        <ul className="flex flex-wrap items-end gap-x-9 gap-y-8">
          {unlocked.map(({ id, level }) => {
            const entry = findAchievement(id)
            if (!entry) return null
            return (
              <li key={id} className="w-28 text-center sm:w-32">
                <Emblem shape={CATEGORIES[entry.category].shape} motif={entry.motif} metal={metalOf(entry, level)} className="mx-auto w-24 sm:w-28" />
                <span className="mt-3 block font-semibold leading-tight">{text(entry.title)}</span>
                {entry.steps.length > 1 && <span className="block text-foreground/65">{text(LEVELS[level - 1].title)}</span>}
              </li>
            )
          })}
        </ul>
      </>
    ),
    about: profile.bio && <>{heading(text({ en: "About me", de: "Über mich" }))}<div className="prose prose-lg prose-invert max-w-[65ch] prose-a:text-primary"><ReactMarkdown>{profile.bio}</ReactMarkdown></div></>,
    links: linked.length > 0 && (
      <>
        {heading(text({ en: "Links", de: "Links" }))}
        <ul className="flex flex-wrap gap-3">
          {linked.map(({ account, href }) => {
            const provider = providerMap[account.provider]
            const Icon = provider?.icon ?? LinkIcon
            return <li key={account.id}><a href={href} target="_blank" rel="noreferrer nofollow" className="btn btn-line"><Icon className="size-4" /> {provider?.label ?? account.provider}</a></li>
          })}
        </ul>
      </>
    ),
    servers: profile.activeGuilds.length > 0 && <>{heading(text({ en: "VectoBeat plays here", de: "Hier spielt VectoBeat" }))}<ul className="flex flex-wrap gap-x-8 gap-y-2 text-xl">{profile.activeGuilds.map((guild) => <li key={guild.id}>{guild.name}</li>)}</ul></>,
  }
  const shown = design.sections.filter((id) => sections[id])

  return (
    <div className="min-h-screen flex flex-col">
      <Navigation />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org", "@type": "ProfilePage",
          mainEntity: { "@type": "Person", name: profile.displayName, alternateName: `@${profile.handle}`, url: buildProfilePageUrl(profile.handle), description: buildProfileSeoDescription(profile), image: profile.avatarUrl ? buildProfileAvatarUrl(profile.handle) : undefined, sameAs: linked.map(({ href }) => href) },
        })}
      />
      <main className="flex-1 pb-24" style={{ "--primary": colour } as React.CSSProperties}>
        <CoverArt cover={design.cover} colour={colour} className="mt-16 block h-44 w-full sm:h-64 lg:h-80" />
        <header className="wrap relative -mt-14 flex flex-col gap-5 sm:-mt-16 sm:flex-row sm:items-end sm:gap-8">
          <div className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-2xl border-4 border-background bg-secondary font-display text-4xl font-extrabold text-secondary-foreground sm:size-40">
            {profile.avatarUrl ? <Image src={profileAvatarPath(profile.handle)} alt="" width={160} height={160} className="size-full object-cover" unoptimized /> : profile.displayName.slice(0, 2).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1 sm:pt-20">
            <h1 className="break-words text-4xl font-extrabold sm:text-6xl">{profile.displayName}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-lg text-foreground/65">
              <span>@{profile.handle}</span>
              {profile.role && profile.role !== "member" && <RoleBadge role={profile.role} />}
              {profile.location && <span>{profile.location}</span>}
              {website && <a href={website.href} target="_blank" rel="noreferrer nofollow" className="text-primary underline underline-offset-4">{website.hostname}</a>}
            </p>
          </div>
          {ownHandle === profile.handle ? <Link href="/profile/edit" className="btn btn-line self-start sm:self-end">{text({ en: "Edit profile", de: "Profil bearbeiten" })}</Link> : viewer && <FriendButton handle={profile.handle} />}
        </header>
        {profile.headline && <p className="wrap mt-7 text-xl text-foreground/85 sm:text-2xl"><span className="block max-w-[56ch]">{profile.headline}</span></p>}
        <div className="wrap mt-14 space-y-16">
          {shown.map((id) => <section key={id}>{sections[id]}</section>)}
          {shown.length === 0 && <p className="text-lg text-foreground/70">{ownHandle === profile.handle ? text({ en: "It is still empty here. Put a few records on the shelf.", de: "Hier ist noch alles leer. Stell ein paar Platten ins Regal." }) : text({ en: "It is still empty here.", de: "Hier ist noch alles leer." })}</p>}
        </div>
      </main>
      <Footer />
    </div>
  )
}
