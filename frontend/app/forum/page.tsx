export const dynamic = "force-dynamic"
export { generateMetadata } from "./metadata"

import { getText } from "@/lib/ui-language-server"
import { PageHeader } from "@/components/site/page-header"
import Link from "next/link"

import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ForumComposer } from "@/components/forum-actions"
import { listForumCategories, listForumThreads } from "@/lib/db"
import { siteUrl } from "@/lib/seo"
import { getForumViewerContext } from "./utils"
import DOMPurify from "isomorphic-dompurify"
import { topicWords } from "@/lib/forum-topics"
import type { Words } from "@/lib/i18n/translate"



export default async function ForumPage() {
  const text = await getText()
  const show = (value: string | Words) => (typeof value === "string" ? value : text(value))
  const viewer = await getForumViewerContext()
  const categories = await listForumCategories()
  const allThreads = await listForumThreads()

  const latestThreads = allThreads.slice(0, 6)
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: "VectoBeat Forum",
      description:
        "Questions and answers from people who run VectoBeat on their Discord server.",
      url: `${siteUrl}/forum`,
      about: categories.map((cat) => ({
        "@type": "Thing",
        name: cat.title,
        description: cat.description ?? `${cat.threadCount} threads in ${cat.title}`,
        url: `${siteUrl}/forum/${cat.slug}`,
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: siteUrl },
        { "@type": "ListItem", position: 2, name: "Forum", item: `${siteUrl}/forum` },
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
      <PageHeader
        object="bubble"
        title={text({ en: "Ask, answer, show your setup.", de: "Fragen, antworten, Setup zeigen." })}
        intro={text({ en: "Everyone can read along. With Pro or Enterprise you write yourself, and the team answers here too.", de: "Mitlesen können alle. Mit Pro oder Enterprise schreibst du selbst, und auch das Team antwortet hier." })}
        actions={
          <>
            <a href="#topics" className="btn btn-flow">{text({ en: "Pick a topic", de: "Thema wählen" })}</a>
            <a href="https://discord.gg/RkZWWHW9hk" target="_blank" rel="noopener noreferrer" className="btn btn-line">{text({ en: "Ask on Discord instead", de: "Lieber auf Discord fragen" })}</a>
          </>
        }
      />

      <section id="topics" className="wrap scroll-mt-20 pb-20">
        <h2 className="text-3xl font-extrabold sm:text-4xl">{text({ en: "Topics", de: "Themen" })}</h2>
        <ul className="mt-6 border-t border-border">
          {categories.map((cat) => {
            const slug = typeof cat.slug === "string" ? cat.slug.trim() : ""
            return (
              <li key={cat.slug} className="border-b border-border">
                <Link href={/^[A-Za-z0-9-_]+$/.test(slug) ? `/forum/${slug}` : "/forum"} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-8 py-5">
                  <span>
                    <span className="block text-2xl font-semibold transition-colors group-hover:text-primary">{show(topicWords(cat).title)}</span>
                    {topicWords(cat).description && <span className="mt-1 block text-lg text-foreground/65">{show(topicWords(cat).description ?? "")}</span>}
                  </span>
                  <span className="text-foreground/60">{cat.threadCount} {cat.threadCount === 1 ? text({ en: "thread", de: "Beitrag" }) : text({ en: "threads", de: "Beiträge" })}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      {latestThreads.length > 0 && (
        <section className="wrap pb-20">
          <h2 className="text-3xl font-extrabold sm:text-4xl">{text({ en: "Just written", de: "Gerade geschrieben" })}</h2>
          <ul className="mt-6 border-t border-border">
            {latestThreads.map((thread) => {
              const safe = [thread.categorySlug, thread.id].every((part) => typeof part === "string" && /^[A-Za-z0-9-_]+$/.test(part))
              return (
                <li key={thread.id} className="border-b border-border">
                  <Link href={safe ? `/forum/${thread.categorySlug}/${thread.id}` : "/forum"} className="group block py-5">
                    <span className="block text-xl font-semibold transition-colors group-hover:text-primary">{thread.title}</span>
                    {thread.summary && <span className="mt-1 block text-lg text-foreground/65">{thread.summary}</span>}
                    <span className="mt-1.5 block text-foreground/55">
                      {show(topicWords({ slug: thread.categorySlug ?? "", title: thread.categoryTitle ?? "Forum" }).title)}, {thread.replies} {thread.replies === 1 ? text({ en: "reply", de: "Antwort" }) : text({ en: "replies", de: "Antworten" })}
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {viewer.canPost && categories.length > 0 && (
        <section className="wrap max-w-3xl pb-24">
          <ForumComposer discordId={viewer.discordId ?? ""} categories={categories.map((cat) => ({ slug: cat.slug, title: show(topicWords(cat).title) }))} />
        </section>
      )}

      </main>
      <Footer />
    </div>
  )
}
