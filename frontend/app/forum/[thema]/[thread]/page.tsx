export const dynamic = "force-dynamic"
export { generateMetadata } from "./metadata"

import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft, Check } from "lucide-react"
import { AnswerForm } from "@/components/community/forum-forms"
import { PostTools } from "@/components/community/post-tools"
import { ThreadState } from "@/components/community/thread-state"
import { WriteGate } from "@/components/community/write-gate"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { orEmpty } from "@/lib/community/core"
import type { Post } from "@/lib/community/forum"
import { threadFor } from "@/lib/community/forum-pages"
import { gateOf } from "@/lib/community/gate"
import { getViewer } from "@/lib/community/viewer"
import { spoken } from "@/lib/community/starter-words"
import { topicWords } from "@/lib/forum-topics"
import { jsonLd } from "@/lib/json-ld"
import { siteUrl } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"
import { cn } from "@/lib/utils"

export default async function ForumThreadPage({ params }: { params: Promise<{ thema: string; thread: string }> }) {
  const { thema, thread: id } = await params
  const [text, viewer] = await Promise.all([getText(), getViewer()])
  const thread = await orEmpty(threadFor(decodeURIComponent(id), viewer), null)
  if (!thread || thread.slug !== decodeURIComponent(thema)) notFound()

  const topic = topicWords({ slug: thread.slug, title: thread.topic }).title
  const words = spoken({ id: thread.id, title: thread.title, body: thread.question?.body })
  const [title, question] = [text(words.title), text(words.body)]
  const path = `/forum/${encodeURIComponent(thread.slug)}/${encodeURIComponent(thread.id)}`
  const when = new Intl.DateTimeFormat(text.locale, { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin" })
  const nameOf = (post: Post) => post.author ?? (post.fromDiscord ? text({ en: "Somebody on Discord", de: "Jemand auf Discord" }) : text({ en: "Member", de: "Mitglied" }))
  const schema = (post: Post) => ({ "@type": "Answer", text: post.body, dateCreated: post.at, author: { "@type": "Person", name: post.author ?? "Discord" }, url: `${siteUrl}${path}#${post.id}` })

  const who = (post: Post) => (
    <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
      {post.handle ? <Link href={`/profile/${encodeURIComponent(post.handle)}`} className="text-lg font-semibold hover:text-primary">{nameOf(post)}</Link> : <span className="text-lg font-semibold">{nameOf(post)}</span>}
      {post.role === "team" && <span className="text-primary">{text({ en: "Team", de: "Team" })}</span>}
      {post.role === "helper" && <span className="text-[#c4a3ff]">{text({ en: "Helper", de: "Helfer" })}</span>}
      {post.badges.map((badge) => <span key={badge} className="rounded-md bg-secondary/35 px-2 text-sm leading-6 text-[#e4d8ff]">{badge}</span>)}
      <time dateTime={post.at} className="text-foreground/60">{when.format(new Date(post.at))}</time>
      {post.fromDiscord && <span className="text-foreground/60">{text({ en: "from Discord", de: "von Discord" })}</span>}
      {post.waiting && <span className="text-amber-300">{text({ en: "waiting for a check, only you and the team see it", de: "wartet auf Prüfung, nur du und das Team sehen es" })}</span>}
    </p>
  )
  const tools = (post: Post, isQuestion = false) => (
    <PostTools threadId={thread.id} postId={post.id} isQuestion={isQuestion} solution={post.solution} mayMark={!post.waiting && !thread.waiting && Boolean(thread.mine || viewer?.helper)} mayDelete={Boolean(post.mine || viewer?.staff)} mine={post.mine} signedIn={Boolean(viewer)} />
  )

  return (
    <div className="min-h-screen">
      <Navigation />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={jsonLd({
          "@context": "https://schema.org",
          "@type": "QAPage",
          mainEntity: {
            "@type": "Question", name: title, text: thread.question ? question : title, answerCount: thread.answers.length, dateCreated: thread.question?.at ?? thread.at, author: { "@type": "Person", name: thread.question?.author ?? "VectoBeat" },
            ...(thread.answers.some((post) => post.solution) ? { acceptedAnswer: schema(thread.answers[0]) } : {}),
            suggestedAnswer: thread.answers.filter((post) => !post.solution && !post.waiting).map(schema),
          },
        })}
      />
      <main className="wrap max-w-4xl pb-24 pt-28 md:pt-36">
        <Link href={`/forum/${encodeURIComponent(thread.slug)}`} className="inline-flex min-h-10 items-center gap-2 text-foreground/65 hover:text-primary"><ArrowLeft size={18} aria-hidden /> {typeof topic === "string" ? topic : text(topic)}</Link>
        <h1 className="mt-3 break-words text-4xl font-extrabold sm:text-5xl">{title}</h1>
        {thread.waiting && <p className="mt-5 text-lg text-amber-300">{text({ en: "We take a short look at this first. Until then only you and the team see it.", de: "Wir sehen kurz drüber. Bis dahin seht nur du und das Team es." })}</p>}

        <article className="mt-8" id={thread.question?.id}>
          {thread.question ? (
            <>
              {who(thread.question)}
              <p className="mt-3 whitespace-pre-line break-words text-xl leading-relaxed">{question}</p>
              {tools(thread.question, true)}
            </>
          ) : <p className="text-lg text-foreground/65">{text({ en: "The question was deleted by its author.", de: "Die Frage wurde von der Person gelöscht, die sie gestellt hat." })}</p>}
        </article>
        {viewer?.staff && <ThreadState key={thread.status} threadId={thread.id} status={thread.status} />}

        <h2 className="mt-14 text-3xl font-extrabold">
          {thread.answers.length === 0 ? text({ en: "No answer yet", de: "Noch keine Antwort" }) : thread.answers.length === 1 ? text({ en: "1 answer", de: "1 Antwort" }) : text({ en: `${thread.answers.length} answers`, de: `${thread.answers.length} Antworten` })}
        </h2>
        <ol className="mt-6">
          {thread.answers.map((post) => (
            <li key={post.id} id={post.id} className={cn("scroll-mt-24 py-7", post.solution ? "-mx-5 rounded-xl bg-[#2a1156] px-5 sm:-mx-8 sm:px-8" : "border-b border-border")}>
              {post.solution && <p className="font-display mb-3 flex items-center gap-2 text-xl font-extrabold text-primary"><Check size={22} strokeWidth={3} aria-hidden /> {text({ en: "This helped", de: "Das hat geholfen" })}</p>}
              {who(post)}
              <p className="mt-2 whitespace-pre-line break-words text-lg leading-relaxed text-foreground/90">{post.body}</p>
              {tools(post)}
            </li>
          ))}
        </ol>

        <section id="answer" className="mt-14 scroll-mt-24">
          {thread.closed && !viewer?.staff ? (
            <p className="text-lg text-foreground/75">{text({ en: "This thread is closed. You can still read it.", de: "Dieser Beitrag ist geschlossen. Lesen kannst du ihn weiter." })}</p>
          ) : !thread.waiting && (
            <WriteGate start={gateOf(viewer)} title={text({ en: "Do you know the answer?", de: "Weißt du die Antwort?" })} back={`${path}#answer`}>
              <AnswerForm threadId={thread.id} />
            </WriteGate>
          )}
        </section>
      </main>
      <Footer />
    </div>
  )
}
