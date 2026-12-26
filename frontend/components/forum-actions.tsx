"use client"

import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import { useState, type FormEvent } from "react"
import { apiClient } from "@/lib/api-client"

type Category = { slug: string; title: string }

export function ForumComposer({
  discordId,
  categories,
  onCreated,
}: {
  discordId: string
  categories: Category[]
  onCreated?: () => void
}) {
  const tr = useTr()
  const [category, setCategory] = useState(categories[0]?.slug ?? "")
  const [title, setTitle] = useState("")
  const [summary, setSummary] = useState("")
  const [tags, setTags] = useState("")
  const [body, setBody] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const reset = () => {
    setTitle("")
    setSummary("")
    setTags("")
    setBody("")
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitting(true)
    setMessage(null)
    try {
      await apiClient<any>("/api/forum/threads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          discordId,
          category,
          title,
          summary,
          tags: tags
            .split(",")
            .map((tag) => tag.trim())
            .filter(Boolean),
          body,
        }),
      })
      setMessage("Posted. One moment …")
      reset()
      onCreated?.()
      // Reload to show fresh data with minimal effort
      setTimeout(() => window.location.reload(), 500)
    } catch (error) {
      const reason = error instanceof Error ? error.message : "error"
      setMessage(`That did not work: ${reason}`)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="panel space-y-4 p-6">
      <h2 className="text-2xl font-extrabold"><T>Ask something</T></h2>
      <div className="grid gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-foreground/80"><T>Category</T></span>
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="field"
            required
          >
            {categories.map((cat) => (
              <option key={cat.slug} value={cat.slug}>
                {cat.title}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          <span className="text-foreground/80"><T>Title</T></span>
          <input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            className="field"
            maxLength={200}
            required
            placeholder={tr("How do I keep it quiet during a match?")}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1">
        <span className="text-foreground/80"><T>Short description</T></span>
        <input
          value={summary}
          onChange={(event) => setSummary(event.target.value)}
          className="field"
          maxLength={400}
          placeholder={tr("What is it about? (optional)")}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-foreground/80"><T>Tags</T></span>
        <input
          value={tags}
          onChange={(event) => setTags(event.target.value)}
          className="field"
          maxLength={120}
          placeholder={tr("volume, gaming")}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="text-foreground/80"><T>Post</T></span>
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          className="field min-h-32"
          maxLength={5000}
          required
          placeholder={tr("What did you try, and what happened?")}
        />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {message && <p role="status" className="text-foreground/70"><T>{message}</T></p>}
        <button
          type="submit"
          disabled={submitting}
          className="btn btn-flow disabled:opacity-60"
        >
          <T>{submitting ? "Sending …" : "Post question"}</T>
        </button>
      </div>
    </form>
  )
}

export function ForumReplyBox({
  discordId,
  threadId,
  onPosted,
}: {
  discordId: string
  threadId: string
  onPosted?: () => void
}) {
  const tr = useTr()
  const [body, setBody] = useState("")
  const [posting, setPosting] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setPosting(true)
    setMessage(null)
    try {
      await apiClient<any>("/api/forum/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ discordId, threadId, body }),
      })
      setBody("")
      setMessage("Posted. One moment …")
      onPosted?.()
      setTimeout(() => window.location.reload(), 400)
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Error"
      setMessage(`That did not work: ${reason}`)
    } finally {
      setPosting(false)
    }
  }

  return (
    <form onSubmit={submit} className="panel space-y-4 p-6">
      <label className="flex flex-col gap-2">
        <span className="font-semibold"><T>Reply</T></span>
        <textarea
          value={body}
          onChange={(event) => setBody(event.target.value)}
          className="field min-h-28"
          maxLength={5000}
          required
          placeholder={tr("What helped you?")}
        />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {message && <span className="text-foreground/70"><T>{message}</T></span>}
        <button
          type="submit"
          disabled={posting}
          className="btn btn-flow disabled:opacity-60"
        >
          <T>{posting ? "Sending …" : "Post reply"}</T>
        </button>
      </div>
    </form>
  )
}
