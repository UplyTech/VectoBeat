export const dynamic = "force-dynamic"
export { generateMetadata } from "./metadata"

import { Words as MovingWords } from "@/components/site/words"
import Link from "next/link"
import { QuestionForm } from "@/components/community/forum-forms"
import { ForumSearch } from "@/components/community/solved-search"
import { ThreadList } from "@/components/community/thread-list"
import { WriteGate } from "@/components/community/write-gate"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { PageHeader } from "@/components/site/page-header"
import { orEmpty } from "@/lib/community/core"
import { gateOf } from "@/lib/community/gate"
import { getViewer } from "@/lib/community/viewer"
import { forumTopics, forumThreads } from "@/lib/community/forum-pages"
import { topicWords } from "@/lib/forum-topics"
import type { Words } from "@/lib/i18n/translate"
import { jsonLd } from "@/lib/json-ld"
import { siteUrl } from "@/lib/seo"
import { DISCORD_SERVER_URL } from "@/lib/site-links"
import { getText } from "@/lib/ui-language-server"

export default async function ForumPage() {
  const [text, viewer, topics, threads] = await Promise.all([getText(), getViewer(), forumTopics(), orEmpty(forumThreads({ limit: 12 }), [])])
  const show = (value: string | Words) => (typeof value === "string" ? value : text(value))
  return (
    <div className="min-h-screen">
      <Navigation />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd([
          { "@context": "https://schema.org", "@type": "CollectionPage", name: "VectoBeat Forum", description: "Questions and answers from people who run VectoBeat on their Discord server.", url: `${siteUrl}/forum`, about: topics.map((topic) => ({ "@type": "Thing", name: topic.title, url: `${siteUrl}/forum/${topic.slug}` })) },
          { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: siteUrl }, { "@type": "ListItem", position: 2, name: "Forum", item: `${siteUrl}/forum` }] },
        ])}
      />
      <main>
        <PageHeader
          scene="radio" form="photo"
          title={text({ en: "Somebody knows.", de: "Irgendwer weiß es." })}
          intro={text({ en: "Search first, maybe it is already solved. Everybody can read along here.", de: "Such zuerst, vielleicht ist es schon gelöst. Mitlesen können hier alle." })}
        >
          <ForumSearch />
        </PageHeader>

        <div className="wrap grid items-start gap-x-16 gap-y-14 pb-20 lg:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
          <section>
            <h2 className="mb-6 text-3xl font-extrabold sm:text-4xl"><MovingWords>{text({ en: "Just written", de: "Gerade geschrieben" })}</MovingWords></h2>
            {threads.length > 0 ? <ThreadList threads={threads} withTopic /> : <p className="max-w-[46ch] text-lg text-foreground/75">{text({ en: "It is still quiet here. Yours would be the first question.", de: "Hier ist es noch still. Deine Frage wäre die erste." })}</p>}
          </section>
          <nav aria-label={text({ en: "Topics", de: "Themen" })}>
            <h2 className="mb-3 text-2xl font-extrabold"><MovingWords>{text({ en: "Topics", de: "Themen" })}</MovingWords></h2>
            <ul>
              {topics.map((topic) => {
                const words = topicWords(topic)
                return (
                  <li key={topic.slug}>
                    <Link href={`/forum/${encodeURIComponent(topic.slug)}`} className="group block py-2.5">
                      <span className="text-lg font-semibold group-hover:text-primary">{show(words.title)}</span>
                      {topic.threadCount > 0 && <span className="ml-2 text-foreground/55">{topic.threadCount}</span>}
                      {words.description && <span className="block text-foreground/65">{show(words.description)}</span>}
                    </Link>
                  </li>
                )
              })}
            </ul>
          </nav>
        </div>

        <section id="ask" className="wrap scroll-mt-20 pb-24">
          <div className="bg-[#251049] p-6 sm:p-12">
            <div className="max-w-2xl">
              <WriteGate start={gateOf(viewer)} title={text({ en: "Ask something", de: "Etwas fragen" })} back="/forum#ask">
                <QuestionForm topics={topics.map((topic) => ({ slug: topic.slug, title: show(topicWords(topic).title) }))} mails={Boolean(viewer?.member.mailReplies)} />
              </WriteGate>
              <p className="mt-8 text-foreground/65">
                {text({ en: "Questions from here also appear on ", de: "Fragen von hier erscheinen auch auf " })}
                <a href={DISCORD_SERVER_URL} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-4">{text({ en: "our Discord server", de: "unserem Discord-Server" })}</a>
                {text({ en: ", and answers from there come back here.", de: ", und Antworten von dort kommen hierher zurück." })}
              </p>
            </div>
          </div>
        </section>
        {viewer?.helper && (
          <p className="wrap pb-16"><Link href="/community/moderation" className="btn btn-line">{text({ en: "Waiting for a check", de: "Wartet auf Prüfung" })}</Link></p>
        )}
      </main>
      <Footer />
    </div>
  )
}
