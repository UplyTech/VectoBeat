"use client"

import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { useText } from "@/lib/ui-language"
import { CheckRow } from "./check-row"
import { useCommunity } from "./use-community"

const HELD = { en: "Thank you. We take a short look at it first, then everybody can see it.", de: "Danke. Wir sehen kurz drüber, dann können ihn alle lesen." }

export function QuestionForm({ topics, mails }: { topics: Array<{ slug: string; title: string }>; mails: boolean }) {
  const text = useText()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    setNote(null)
    try {
      const thread = await ask<{ id: string; slug: string; waiting: boolean }>("/api/forum/threads", { method: "POST", data: Object.fromEntries(new FormData(form)) })
      if (!thread.waiting) return router.push(`/forum/${thread.slug}/${thread.id}`)
      form.reset()
      setNote({ good: true, words: text(HELD) })
    } catch (error) {
      setNote({ good: false, words: problem(error) })
    }
    setBusy(false)
  }

  return (
    <form onSubmit={(event) => void send(event)} className="grid gap-5">
      <h2 className="text-3xl font-extrabold">{text({ en: "Ask something", de: "Etwas fragen" })}</h2>
      {topics.length > 1 ? (
        <label className="grid gap-1.5 font-medium">
          {text({ en: "Topic", de: "Thema" })}
          <select name="category" className="field" required>
            {topics.map((topic) => <option key={topic.slug} value={topic.slug}>{topic.title}</option>)}
          </select>
        </label>
      ) : <input type="hidden" name="category" value={topics[0]?.slug} />}
      <label className="grid gap-1.5 font-medium">
        {text({ en: "Your question in one sentence", de: "Deine Frage in einem Satz" })}
        <input name="title" required minLength={8} maxLength={160} className="field" placeholder={text({ en: "How do I keep it quiet during a match?", de: "Wie bleibt es während einer Runde leise?" })} />
      </label>
      <label className="grid gap-1.5 font-medium">
        {text({ en: "What did you try, and what happened?", de: "Was hast du probiert, und was ist passiert?" })}
        <textarea name="body" required minLength={10} maxLength={5000} rows={6} className="field" />
      </label>
      <CheckRow step="mail-replies" start={mails} label={text({ en: "Mail me when somebody answers", de: "Schreib mir eine Mail, wenn jemand antwortet" })} hint={text({ en: "Every mail has a link to switch it off.", de: "In jeder Mail steht ein Link zum Abbestellen." })} />
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy} className="btn btn-flow disabled:opacity-60">{text({ en: "Post question", de: "Frage stellen" })}</button>
        <p role="status" className={note?.good === false ? "text-amber-300" : "text-foreground/80"}>{note?.words}</p>
      </div>
    </form>
  )
}

export function AnswerForm({ threadId }: { threadId: string }) {
  const text = useText()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    setBusy(true)
    setNote(null)
    try {
      const { waiting } = await ask<{ waiting: boolean }>("/api/forum/posts", { method: "POST", data: { threadId, body: String(new FormData(form).get("body") ?? "") } })
      form.reset()
      setNote({ good: true, words: waiting ? text(HELD) : text({ en: "Your answer is there.", de: "Deine Antwort ist da." }) })
      router.refresh()
    } catch (error) {
      setNote({ good: false, words: problem(error) })
    }
    setBusy(false)
  }

  return (
    <form onSubmit={(event) => void send(event)} className="grid gap-4">
      <label className="grid gap-3">
        <span className="font-display text-3xl font-extrabold">{text({ en: "Your answer", de: "Deine Antwort" })}</span>
        <textarea name="body" required minLength={2} maxLength={5000} rows={5} className="field" placeholder={text({ en: "What helped you?", de: "Was hat dir geholfen?" })} />
      </label>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={busy} className="btn btn-flow disabled:opacity-60">{text({ en: "Post answer", de: "Antworten" })}</button>
        <p role="status" className={note?.good === false ? "text-amber-300" : "text-foreground/80"}>{note?.words}</p>
      </div>
    </form>
  )
}
