import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ForumStatus } from "@/components/forum-status"
import { ForumReplyBox } from "@/components/forum-actions"
import { listForumCategories, listForumPosts, listForumThreads } from "@/lib/db"
import { topicWords } from "@/lib/forum-topics"
import type { Words } from "@/lib/i18n/translate"
import { getText } from "@/lib/ui-language-server"
import { siteUrl } from "@/lib/seo"
import { getForumViewerContext, resolveForumParams } from "../../utils"
import DOMPurify from "isomorphic-dompurify"

type Params = { thema: string; thread: string }

const formatDate = (value: string, locale: string) => {
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(value))
  } catch {
    return value
  }
}

const safeSegment = (value: string) => {
  const raw = typeof value === "string" ? value.trim() : ""
  if (/^[A-Za-z0-9-_]+$/.test(raw)) return raw
  try {
    return encodeURIComponent(raw)
  } catch {
    return ""
  }
}

export default async function ForumThreadPage({ params }: { params: Promise<Params> | Params }) {
  const { thema, thread } = await resolveForumParams(params)
  const categorySlug = decodeURIComponent(thema)
  const threadId = decodeURIComponent(thread)

  const [viewer, categories, threads] = await Promise.all([
    getForumViewerContext(),
    listForumCategories(),
    listForumThreads(categorySlug),
  ])

  const category = categories.find((entry) => entry.slug === categorySlug)
  if (!category) {
    notFound()
  }

  const currentThread = threads.find((entry) => entry.id === threadId)
  if (!currentThread) {
    notFound()
  }

  const text = await getText()
  const show = (value: string | Words) => (typeof value === "string" ? value : text(value))
  const posts = await listForumPosts(currentThread.id)

  const otherThreads = threads.filter((entry) => entry.id !== currentThread.id).slice(0, 6)
  const safeCategorySlug = safeSegment(category.slug)
  const safeThreadId = safeSegment(currentThread.id)
  const safeCategoryPath = safeCategorySlug ? `/forum/${safeCategorySlug}` : "/forum"
  const safeThreadPath = safeCategorySlug && safeThreadId ? `/forum/${safeCategorySlug}/${safeThreadId}` : "/forum"
  const buildThreadPath = (id: string) => {
    const safeId = safeSegment(id)
    return safeCategorySlug && safeId ? `/forum/${safeCategorySlug}/${safeId}` : safeCategoryPath
  }
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "DiscussionForumPosting",
      headline: currentThread.title,
      articleBody: currentThread.summary || `${currentThread.replies} replies in this VectoBeat discussion.`,
      url: `${siteUrl}${safeThreadPath}`,
      about: currentThread.tags?.join(", "),
      isPartOf: `${siteUrl}${safeCategoryPath}`,
      interactionStatistic: [
        {
          "@type": "InteractionCounter",
          interactionType: "https://schema.org/CommentAction",
          userInteractionCount: currentThread.replies,
        },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Forum", item: `${siteUrl}/forum` },
        { "@type": "ListItem", position: 3, name: category.title, item: `${siteUrl}${safeCategoryPath}` },
        { "@type": "ListItem", position: 4, name: currentThread.title, item: `${siteUrl}${safeThreadPath}` },
      ],
    },
  ]

  // Sichere JSON-Daten vor XSS-Angriffen
  const safeJsonData = DOMPurify.sanitize(JSON.stringify(structuredData), {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
    KEEP_CONTENT: true
  })

  return (
    <div className="min-h-screen">
      <Navigation />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonData }}
        className="sr-only"
      />

      <main className="wrap grid items-start gap-x-14 gap-y-12 pb-24 pt-28 md:pt-36 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <article>
          <Link href={safeCategoryPath} className="inline-flex items-center gap-2 text-foreground/65 hover:text-primary">
            <ArrowLeft size={18} aria-hidden /> {show(topicWords(category).title)}
          </Link>
          <h1 className="mt-4 text-4xl font-extrabold sm:text-5xl">{currentThread.title}</h1>
          {currentThread.summary && <p className="mt-4 text-lg text-foreground/75 sm:text-xl">{currentThread.summary}</p>}
          {["locked", "archived"].includes(currentThread.status) && (
            <p className="mt-4 text-foreground/70">{text({ en: "This thread is closed. You can still read it.", de: "Dieser Beitrag ist geschlossen. Lesen kannst du ihn weiter." })}</p>
          )}

          {viewer.canModerate && viewer.discordId && <ForumStatus discordId={viewer.discordId} threadId={currentThread.id} status={currentThread.status || "open"} />}

          <ol className="mt-10 space-y-8">
            {posts.map((post) => (
              <li key={post.id} className="grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-4">
                <span aria-hidden className="grid size-11 place-items-center rounded-full bg-secondary font-display text-lg font-extrabold text-secondary-foreground">
                  {(post.authorName || "?").slice(0, 1).toUpperCase()}
                </span>
                <div>
                  <p className="flex flex-wrap items-baseline gap-x-3">
                    <span className="font-semibold">{post.authorName || text({ en: "Member", de: "Mitglied" })}</span>
                    {["admin", "operator"].includes(post.role ?? "") && <span className="text-primary">{text({ en: "Team", de: "Team" })}</span>}
                    <time dateTime={new Date(post.createdAt).toISOString()} className="text-foreground/55">{formatDate(post.createdAt, text.locale)}</time>
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-lg leading-relaxed text-foreground/85">{post.body}</p>
                </div>
              </li>
            ))}
          </ol>
          {posts.length === 0 && <p className="text-lg text-foreground/70">{text({ en: "No answer yet.", de: "Noch keine Antwort." })}</p>}

          <div className="mt-12">
            {viewer.canComment ? (
              <ForumReplyBox discordId={viewer.discordId ?? ""} threadId={currentThread.id} />
            ) : (
              <div className="panel p-6">
                <h2 className="text-2xl font-extrabold">{text({ en: "Do you know the answer?", de: "Weißt du die Antwort?" })}</h2>
                <p className="mt-2 max-w-[56ch] text-foreground/75">
                  {text({ en: "Replying comes with Pro and Enterprise. On our Discord server everyone can join in.", de: "Antworten ist bei Pro und Enterprise dabei. Auf unserem Discord-Server können alle mitreden." })}
                </p>
                <div className="mt-5 flex flex-wrap gap-3">
                  <a href="https://discord.gg/RkZWWHW9hk" target="_blank" rel="noopener noreferrer" className="btn btn-flow">{text({ en: "Join on Discord", de: "Auf Discord mitreden" })}</a>
                  <Link href={viewer.discordId ? "/pricing" : "/login"} className="btn btn-line">{viewer.discordId ? text({ en: "See plans", de: "Pläne ansehen" }) : text({ en: "Sign in", de: "Anmelden" })}</Link>
                </div>
              </div>
            )}
          </div>
        </article>

        {otherThreads.length > 0 && (
          <aside className="lg:pt-10">
            <h2 className="text-xl font-extrabold">{text({ en: "Also in this topic", de: "Auch in diesem Thema" })}</h2>
            <ul className="mt-3 space-y-4">
              {otherThreads.map((entry) => (
                <li key={entry.id}>
                  <Link href={buildThreadPath(entry.id)} className="group block">
                    <span className="block font-semibold transition-colors group-hover:text-primary">{entry.title}</span>
                    {entry.summary && <span className="line-clamp-2 text-foreground/65">{entry.summary}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </main>

      <Footer />
    </div>
  )
}
