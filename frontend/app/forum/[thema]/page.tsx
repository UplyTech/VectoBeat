export const dynamic = "force-dynamic"
export { generateMetadata } from "./metadata"

import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"
import { QuestionForm } from "@/components/community/forum-forms"
import { ThreadList } from "@/components/community/thread-list"
import { WriteGate } from "@/components/community/write-gate"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { orEmpty } from "@/lib/community/core"
import { listThreads, PAGE_SIZE } from "@/lib/community/forum"
import { gateOf } from "@/lib/community/gate"
import { getViewer } from "@/lib/community/viewer"
import { listForumCategories } from "@/lib/db"
import { topicWords } from "@/lib/forum-topics"
import type { Words } from "@/lib/i18n/translate"
import { jsonLd } from "@/lib/json-ld"
import { siteUrl } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

type Props = { params: Promise<{ thema: string }>; searchParams: Promise<{ page?: string }> }

export default async function ForumTopicPage({ params, searchParams }: Props) {
  const slug = decodeURIComponent((await params).thema)
  const page = Math.max(1, Math.trunc(Number((await searchParams).page)) || 1)
  const [text, viewer, topics, threads] = await Promise.all([getText(), getViewer(), listForumCategories(), orEmpty((async () => listThreads({ slug, page }))(), [])])
  const topic = topics.find((entry) => entry.slug === slug)
  if (!topic) notFound()
  const show = (value: string | Words) => (typeof value === "string" ? value : text(value))
  const words = topicWords(topic)
  const path = `/forum/${encodeURIComponent(slug)}`
  return (
    <div className="min-h-screen">
      <Navigation />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({ "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: siteUrl }, { "@type": "ListItem", position: 2, name: "Forum", item: `${siteUrl}/forum` }, { "@type": "ListItem", position: 3, name: topic.title, item: `${siteUrl}${path}` }] })}
      />
      <main>
        <header className="wrap pb-12 pt-28 md:pt-36">
          <Link href="/forum" className="inline-flex min-h-10 items-center gap-2 text-foreground/65 hover:text-primary"><ArrowLeft size={18} aria-hidden /> {text({ en: "Forum", de: "Forum" })}</Link>
          <h1 className="mt-3 max-w-[18ch] text-[2.6rem] font-extrabold sm:text-6xl">{show(words.title)}</h1>
          {words.description && <p className="mt-5 max-w-[58ch] text-lg text-foreground/75 sm:text-xl">{show(words.description)}</p>}
        </header>
        <div className="wrap grid items-start gap-x-16 gap-y-14 pb-24 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
          <section>
            {threads.length > 0 ? <ThreadList threads={threads} /> : <p className="text-lg text-foreground/75">{text({ en: "Nobody has written here yet. The first question is the hardest one.", de: "Hier hat noch niemand geschrieben. Die erste Frage ist die schwerste." })}</p>}
            {(page > 1 || threads.length >= PAGE_SIZE) && (
              <div className="mt-8 flex flex-wrap gap-3">
                {page > 1 && <Link href={`${path}?page=${page - 1}`} className="btn btn-line">{text({ en: "Newer", de: "Neuere" })}</Link>}
                {threads.length >= PAGE_SIZE && <Link href={`${path}?page=${page + 1}`} className="btn btn-line">{text({ en: "Older", de: "Ältere" })}</Link>}
              </div>
            )}
          </section>
          <nav aria-label={text({ en: "Other topics", de: "Andere Themen" })}>
            <h2 className="text-2xl font-extrabold">{text({ en: "Other topics", de: "Andere Themen" })}</h2>
            <ul className="mt-3">
              {topics.filter((entry) => entry.slug !== slug).map((entry) => <li key={entry.slug}><Link href={`/forum/${encodeURIComponent(entry.slug)}`} className="block py-2 text-lg text-foreground/80 hover:text-primary">{show(topicWords(entry).title)}</Link></li>)}
            </ul>
          </nav>
          <section id="ask" className="panel scroll-mt-20 p-6 sm:p-10 lg:col-span-2">
            <div className="max-w-2xl">
              <WriteGate start={gateOf(viewer)} title={text({ en: "Ask something", de: "Etwas fragen" })} back={`${path}#ask`}>
                <QuestionForm topics={[{ slug, title: show(words.title) }]} mails={Boolean(viewer?.member.mailReplies)} />
              </WriteGate>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
