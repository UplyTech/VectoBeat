import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ForumComposer } from "@/components/forum-actions"
import { listForumCategories, listForumThreads } from "@/lib/db"
import { topicWords } from "@/lib/forum-topics"
import type { Words } from "@/lib/i18n/translate"
import { getText } from "@/lib/ui-language-server"
import { siteUrl } from "@/lib/seo"
import { getForumViewerContext, resolveForumParams } from "../utils"
import DOMPurify from "isomorphic-dompurify"

type Params = { thema: string }

const safeSegment = (value: string) => {
  const raw = typeof value === "string" ? value.trim() : ""
  if (/^[A-Za-z0-9-_]+$/.test(raw)) return raw
  try {
    return encodeURIComponent(raw)
  } catch {
    return ""
  }
}

export default async function ForumCategoryPage({ params }: { params: Promise<Params> | Params }) {
  const { thema } = await resolveForumParams(params)
  const slug = decodeURIComponent(thema)

  const [viewer, categories, threads] = await Promise.all([
    getForumViewerContext(),
    listForumCategories(),
    listForumThreads(slug),
  ])

  const category = categories.find((entry) => entry.slug === slug)
  if (!category) {
    notFound()
  }

  const text = await getText()
  const show = (value: string | Words) => (typeof value === "string" ? value : text(value))
  const words = topicWords(category)
  const composerCategories = [category, ...categories.filter((entry) => entry.slug !== category.slug)]
  const safeCategorySlug = safeSegment(category.slug)
  const safeCategoryPath = safeCategorySlug ? `/forum/${safeCategorySlug}` : "/forum"
  const buildThreadPath = (id: string) => {
    const safeId = safeSegment(id)
    return safeCategorySlug && safeId ? `/forum/${safeCategorySlug}/${safeId}` : safeCategoryPath
  }
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: `${category.title} | VectoBeat Forum`,
      description:
        category.description ||
        `Questions and answers about ${category.title} from people who use VectoBeat.`,
      url: `${siteUrl}${safeCategoryPath}`,
      isPartOf: `${siteUrl}/forum`,
      about: threads.map((thread) => ({
        "@type": "DiscussionForumPosting",
        headline: thread.title,
        url: `${siteUrl}${buildThreadPath(thread.id)}`,
        about: thread.tags?.join(", "),
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Forum", item: `${siteUrl}/forum` },
        { "@type": "ListItem", position: 3, name: category.title, item: `${siteUrl}${safeCategoryPath}` },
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

      <main>
      <header className="wrap pb-12 pt-28 md:pt-36">
        <Link href="/forum" className="inline-flex items-center gap-2 text-foreground/65 hover:text-primary">
          <ArrowLeft size={18} aria-hidden /> {text({ en: "All topics", de: "Alle Themen" })}
        </Link>
        <h1 className="mt-4 max-w-[18ch] text-[2.6rem] font-extrabold sm:text-6xl">{show(words.title)}</h1>
        {words.description && <p className="mt-5 max-w-[58ch] text-lg text-foreground/75 sm:text-xl">{show(words.description)}</p>}
      </header>

      <div className="wrap grid items-start gap-x-14 gap-y-12 pb-24 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <section>
          {threads.length === 0 ? (
            <p className="text-lg text-foreground/70">
              {text({ en: "Nobody has written here yet. The first question is the hardest one.", de: "Hier hat noch niemand geschrieben. Die erste Frage ist die schwerste." })}
            </p>
          ) : (
            <ul className="border-t border-border">
              {threads.map((thread) => (
                <li key={thread.id} className="border-b border-border">
                  <Link href={buildThreadPath(thread.id)} className="group grid grid-cols-[minmax(0,1fr)_auto] gap-x-8 py-5">
                    <span>
                      <span className="block text-xl font-semibold transition-colors group-hover:text-primary">{thread.title}</span>
                      {thread.summary && <span className="mt-1 line-clamp-2 text-foreground/70">{thread.summary}</span>}
                    </span>
                    <span className="text-right text-foreground/60">
                      <span className="block">{thread.replies} {thread.replies === 1 ? text({ en: "reply", de: "Antwort" }) : text({ en: "replies", de: "Antworten" })}</span>
                      {thread.status === "resolved" && <span className="block text-primary">{text({ en: "answered", de: "beantwortet" })}</span>}
                      {thread.status === "pinned" && <span className="block text-primary">{text({ en: "pinned", de: "angeheftet" })}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="space-y-10">
          {viewer.canPost ? (
            <ForumComposer discordId={viewer.discordId ?? ""} categories={composerCategories.map((entry) => ({ slug: entry.slug, title: show(topicWords(entry).title) }))} />
          ) : (
            <div className="panel p-6">
              <h2 className="text-2xl font-extrabold">{text({ en: "Write here yourself", de: "Selbst schreiben" })}</h2>
              <p className="mt-2 text-foreground/75">
                {text({ en: "Everyone can read. Writing comes with Pro and Enterprise. On our Discord server you can ask for free.", de: "Lesen können alle. Schreiben ist bei Pro und Enterprise dabei. Auf unserem Discord-Server fragst du kostenlos." })}
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                <a href="https://discord.gg/RkZWWHW9hk" target="_blank" rel="noopener noreferrer" className="btn btn-flow">{text({ en: "Ask on Discord", de: "Auf Discord fragen" })}</a>
                <Link href={viewer.discordId ? "/pricing" : "/login"} className="btn btn-line">{viewer.discordId ? text({ en: "See plans", de: "Pläne ansehen" }) : text({ en: "Sign in", de: "Anmelden" })}</Link>
              </div>
            </div>
          )}
          <nav aria-label={text({ en: "Other topics", de: "Andere Themen" })}>
            <h2 className="text-xl font-extrabold">{text({ en: "Other topics", de: "Andere Themen" })}</h2>
            <ul className="mt-3 space-y-1">
              {categories.filter((entry) => entry.slug !== category.slug).map((entry) => {
                const safeSlug = safeSegment(entry.slug)
                return (
                  <li key={entry.slug}>
                    <Link href={safeSlug ? `/forum/${safeSlug}` : "/forum"} className="block py-1.5 text-foreground/75 hover:text-primary">{show(topicWords(entry).title)}</Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        </aside>
      </div>

      </main>
      <Footer />
    </div>
  )
}
