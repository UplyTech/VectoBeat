"use client"

import { useState } from "react"
import Link from "next/link"
import { ArrowLeft } from "lucide-react"
import { Empty } from "@/components/panel/ui"
import type { ForumCategoryRecord, ForumEventRecord, ForumPostRecord, ForumThreadRecord } from "@/lib/db"
import type { Words } from "@/lib/i18n/translate"
import { useText } from "@/lib/ui-language"
import { Ago, AreaHeader, Heading, Line, State, SureButton, useTeamAction, useTeamData } from "../parts"

type Data = { categories: ForumCategoryRecord[]; threads: ForumThreadRecord[]; posts: ForumPostRecord[]; events: ForumEventRecord[]; startersWaiting?: number }
const ACTIONS: Record<string, Words> = {
  create: { en: "wrote", de: "hat geschrieben" },
  update: { en: "changed", de: "hat geändert" },
  delete: { en: "deleted", de: "hat gelöscht" },
}

export function ForumTool() {
  const text = useText()
  const [category, setCategory] = useState("")
  const [thread, setThread] = useState<ForumThreadRecord | null>(null)
  const { data, failed, busy, reload } = useTeamData<Data>("/api/admin/forum", { category, threadId: thread?.id })
  const { run, busy: deleting } = useTeamAction()
  const remove = async (kind: "threadId" | "postId", id: string) => {
    const done = await run(`/api/admin/forum?${kind}=${encodeURIComponent(id)}`, "DELETE", {}, text({ en: "Deleted", de: "Gelöscht" }))
    if (!done) return
    if (kind === "threadId") setThread(null)
    await reload()
  }
  const addStarters = async () => {
    if (await run("/api/admin/forum", "POST", {}, text({ en: "They are online", de: "Sie sind online" }))) await reload()
  }
  if (thread) {
    const posts = data?.posts.filter((post) => post.threadId === thread.id) ?? []
    return (
      <>
        <button type="button" onClick={() => setThread(null)} className="mb-5 inline-flex min-h-9 items-center gap-2 text-foreground/70 hover:text-primary"><ArrowLeft aria-hidden size={17} /> {text({ en: "All questions", de: "Alle Fragen" })}</button>
        <h1 className="break-words text-3xl font-extrabold">{thread.title}</h1>
        <p className="mt-2 text-foreground/65">{thread.authorName ?? text({ en: "without a name", de: "ohne Namen" })}, <Ago at={thread.createdAt} /></p>
        {thread.summary && <p className="mt-4 max-w-[72ch] whitespace-pre-wrap break-words">{thread.summary}</p>}
        <div className="mt-5"><SureButton disabled={deleting} question={text({ en: "Delete the question with all answers?", de: "Frage mit allen Antworten löschen?" })} yes={text({ en: "Delete", de: "Löschen" })} onYes={() => remove("threadId", thread.id)}>{text({ en: "Delete the question", de: "Frage löschen" })}</SureButton></div>
        <Heading>{text({ en: "Answers", de: "Antworten" })}</Heading>
        <State data={busy ? null : data} failed={failed} onRetry={reload}>
          {posts.length === 0 && <p className="text-foreground/65">{text({ en: "Nobody has answered yet.", de: "Noch hat niemand geantwortet." })}</p>}
          <ul>
            {posts.map((post) => (
              <Line key={post.id} title={<>{post.authorName ?? text({ en: "without a name", de: "ohne Namen" })}, <Ago at={post.createdAt} className="font-normal text-foreground/65" /></>} side={<SureButton disabled={deleting} question={text({ en: "Delete this answer?", de: "Diese Antwort löschen?" })} yes={text({ en: "Delete", de: "Löschen" })} onYes={() => remove("postId", post.id)}>{text({ en: "Delete", de: "Löschen" })}</SureButton>}>
                <p className="max-w-[72ch] whitespace-pre-wrap text-foreground">{post.body}</p>
              </Line>
            ))}
          </ul>
        </State>
      </>
    )
  }
  return (
    <>
      <AreaHeader area="forum" actions={<Link href="/community/moderation" className="btn btn-line">{text({ en: "Reported and held back", de: "Gemeldet und zurückgehalten" })}</Link>} />
      <State data={data} failed={failed} onRetry={reload}>
        {Boolean(data?.startersWaiting) && (
          <section className="mb-8 rounded-xl border border-border bg-card p-5 sm:p-6">
            <h2 className="text-xl font-semibold">{text({ en: "A first word from us", de: "Ein erstes Wort von uns" })}</h2>
            <p className="mt-2 max-w-[68ch] text-foreground/75">{text({ en: "Questions for the forum and ideas to vote on, ready in both languages. They are signed “VectoBeat-Team” and start without votes. You can delete each of them later.", de: "Fragen fürs Forum und Ideen zum Abstimmen, fertig in beiden Sprachen. Sie stehen unter „VectoBeat-Team“ und fangen ohne Stimmen an. Löschen kannst du jeden Beitrag später einzeln." })}</p>
            <button type="button" disabled={deleting} onClick={() => void addStarters()} className="btn btn-flow mt-5 disabled:opacity-60">{data?.startersWaiting === 1 ? text({ en: "Put 1 post online", de: "1 Beitrag online stellen" }) : text({ en: `Put ${data?.startersWaiting} posts online`, de: `${data?.startersWaiting} Beiträge online stellen` })}</button>
          </section>
        )}
        <label className="mb-3 grid max-w-xs gap-1.5">{text({ en: "Topic", de: "Thema" })}
          <select value={category} onChange={(event) => setCategory(event.target.value)} className="field">
            <option value="">{text({ en: "All topics", de: "Alle Themen" })}</option>
            {data?.categories.map((entry) => <option key={entry.id} value={entry.slug}>{entry.title} ({entry.threadCount})</option>)}
          </select>
        </label>
        {data?.threads.length === 0 && <Empty title={text({ en: "No question yet", de: "Noch keine Frage" })} />}
        <ul>
          {data?.threads.map((entry) => (
            <Line key={entry.id} title={entry.title} side={<button type="button" onClick={() => setThread(entry)} className="btn btn-sm btn-line">{text({ en: "Read", de: "Lesen" })}</button>}>
              {entry.authorName ?? text({ en: "without a name", de: "ohne Namen" })}, <Ago at={entry.lastReplyAt ?? entry.createdAt} />, {entry.replies === 1 ? text({ en: "1 answer", de: "1 Antwort" }) : entry.replies ? text({ en: `${entry.replies} answers`, de: `${entry.replies} Antworten` }) : text({ en: "no answer yet", de: "noch keine Antwort" })}
            </Line>
          ))}
        </ul>
        {Boolean(data?.events.length) && (
          <>
            <Heading>{text({ en: "What happened last", de: "Was zuletzt passiert ist" })}</Heading>
            <ul className="space-y-1.5 text-foreground/70">
              {data?.events.slice(0, 15).map((event) => <li key={event.id}><span className="text-foreground">{event.actorName ?? text({ en: "Somebody", de: "Jemand" })}</span> {text(ACTIONS[event.action] ?? { en: event.action, de: event.action })}, <Ago at={event.createdAt} /></li>)}
            </ul>
          </>
        )}
      </State>
    </>
  )
}
