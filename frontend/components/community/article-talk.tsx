"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import { ThumbsDown, ThumbsUp, Trash2 } from "lucide-react"
import type { ArticleComment } from "@/lib/community/comments"
import { useLocale, useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { ReportButton } from "./report-button"
import { useCommunity } from "./use-community"

type Vote = "up" | "down"
type Counts = Record<Vote, number>

/** Below an article: did it help, and what others say about it. */
export function ArticleTalk({ article, signedIn, comments: given, counts: start, vote: first }: { article: string; signedIn: boolean; comments: ArticleComment[]; counts: Counts; vote: Vote | null }) {
  const text = useText()
  const locale = useLocale()
  const { ask, problem } = useCommunity()
  const [counts, setCounts] = useState(start)
  const [vote, setVote] = useState(first)
  const [comments, setComments] = useState(given)
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "long" })
  const path = `/api/blog/${encodeURIComponent(article)}`

  const act = async (work: () => Promise<void>) => {
    setBusy(true)
    setNote(null)
    try {
      await work()
    } catch (error) {
      setNote({ good: false, words: problem(error) })
    }
    setBusy(false)
  }
  const rate = (reaction: Vote) => act(async () => {
    const answer = await ask<{ reactions: Counts; userReaction: Vote | null }>(`${path}/reactions`, { method: "POST", data: { reaction } })
    setCounts(answer.reactions)
    setVote(answer.userReaction)
  })
  const send = (event: FormEvent) => {
    event.preventDefault()
    void act(async () => {
      const { comment, held } = await ask<{ comment: ArticleComment | null; held: boolean }>(`${path}/comments`, { method: "POST", data: { message: draft } })
      if (comment) setComments([comment, ...comments])
      setDraft("")
      setNote({ good: true, words: held ? text({ en: "Sent. Somebody of us looks at it first, then it appears here.", de: "Gesendet. Jemand von uns sieht ihn sich erst an, dann steht er hier." }) : text({ en: "Your comment is below.", de: "Dein Kommentar steht unten." }) })
    })
  }
  const remove = (id: string) => act(async () => {
    await ask(`${path}/comments`, { method: "DELETE", data: { commentId: id } })
    setComments(comments.filter((comment) => comment.id !== id))
  })

  return (
    <section className="mx-auto max-w-[760px] pt-16">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-y border-border py-5">
        <h2 className="font-sans text-xl font-semibold tracking-normal">{text({ en: "Did this help you?", de: "Hat dir das geholfen?" })}</h2>
        <div className="flex gap-2">
          {(["up", "down"] as const).map((kind) => {
            const Icon = kind === "up" ? ThumbsUp : ThumbsDown
            return (
              <button key={kind} type="button" disabled={!signedIn || busy || vote !== null} aria-pressed={vote === kind} onClick={() => void rate(kind)} className={cn("btn btn-line disabled:cursor-default", vote === kind ? "border-primary text-primary" : "disabled:opacity-60")}>
                <Icon aria-hidden size={18} /> {kind === "up" ? text({ en: "Yes", de: "Ja" }) : text({ en: "No", de: "Nein" })}
                {counts[kind] > 0 && <span className="tabular-nums">{counts[kind].toLocaleString(locale)}</span>}
              </button>
            )
          })}
        </div>
      </div>

      <h2 className="mt-12 text-3xl font-extrabold">{text({ en: "What do you think?", de: "Was meinst du?" })}</h2>
      {signedIn ? (
        <form onSubmit={send} className="mt-5 grid gap-3">
          <label className="grid gap-1.5">
            <span className="sr-only">{text({ en: "Your comment", de: "Dein Kommentar" })}</span>
            <textarea value={draft} onChange={(event) => setDraft(event.target.value)} rows={3} maxLength={2000} required className="field" placeholder={text({ en: "Questions, corrections, your own experience", de: "Fragen, Fehler, eigene Erfahrungen" })} />
          </label>
          <p className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <button type="submit" disabled={busy} className="btn btn-flow disabled:opacity-60">{text({ en: "Send comment", de: "Kommentar senden" })}</button>
            <span className="text-foreground/60">{text({ en: "Appears with your Discord name.", de: "Erscheint mit deinem Discord-Namen." })}</span>
          </p>
        </form>
      ) : (
        <p className="mt-4 text-lg text-foreground/75"><Link href={`/login?next=/blog/${encodeURIComponent(article)}`} className="text-primary underline underline-offset-4">{text({ en: "Sign in", de: "Melde dich an" })}</Link>{text({ en: " to write a comment or to say whether it helped.", de: ", um zu kommentieren oder zu sagen, ob es geholfen hat." })}</p>
      )}
      {note && <p role="status" className={cn("mt-3", note.good ? "text-foreground/80" : "text-amber-300")}>{note.words}</p>}
      <ul className="mt-8 border-t border-border empty:hidden">
        {comments.map((comment) => (
          <li key={comment.id} className="border-b border-border py-5">
            <p className="flex flex-wrap items-baseline gap-x-3"><strong className="font-semibold">{comment.author}</strong><time dateTime={comment.createdAt} className="text-foreground/60">{day.format(new Date(comment.createdAt))}</time></p>
            <p className="mt-1.5 whitespace-pre-line break-words text-lg text-foreground/85">{comment.body}</p>
            {signedIn && (
              <div className="mt-2 text-[15px]">
                {comment.mine ? <button type="button" disabled={busy} onClick={() => void remove(comment.id)} className="inline-flex min-h-9 items-center gap-1.5 text-foreground/60 hover:text-foreground"><Trash2 aria-hidden size={15} /> {text({ en: "Delete", de: "Löschen" })}</button> : <ReportButton kind="comment" id={comment.id} />}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
