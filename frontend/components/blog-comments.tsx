"use client"

import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import { useEffect, useState } from "react"
import type { BlogComment } from "@/lib/db"
import { useBlogSession } from "@/hooks/use-blog-session"
import { buildDiscordLoginUrl } from "@/lib/config"
import { apiClient } from "@/lib/api-client"

interface BlogCommentsProps {
  postIdentifier: string
  initialComments: BlogComment[]
}

export function BlogComments({ postIdentifier, initialComments }: BlogCommentsProps) {
  const tr = useTr()
  const session = useBlogSession()
  // The token is optional: without one the request carries the HttpOnly session cookie (R6-3).
  const isAuthenticated = session.status === "authenticated" && !!session.discordId
  const [comments, setComments] = useState<BlogComment[]>(initialComments)
  const [message, setMessage] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [loginUrl, setLoginUrl] = useState<string | null>(null)

  useEffect(() => {
    if (typeof window === "undefined") return
    setLoginUrl(buildDiscordLoginUrl(window.location.href))
  }, [])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    setSuccess(null)

    if (!isAuthenticated || !session.discordId) {
      setError("Please sign in first.")
      return
    }

    if (!message.trim()) {
      setError("Please enter a comment.")
      return
    }

    setSubmitting(true)
    try {
      const payload = await apiClient<any>(`/api/blog/${postIdentifier}/comments`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          author: session.username ?? "Community Member",
          message,
          discordId: session.discordId,
        }),
      })
      if (payload.comment) {
        setComments((prev) => [payload.comment as BlogComment, ...prev])
        setMessage("")
        setSuccess("Thanks for sharing your thoughts!")
      }
    } catch (err) {
      console.error("Failed to submit comment", err)
      setError(err instanceof Error ? err.message : "Unknown error. Please retry.")
    } finally {
      setSubmitting(false)
      setTimeout(() => {
        setError(null)
        setSuccess(null)
      }, 5000)
    }
  }

  return (
    <div className="rounded-lg border border-border/50 bg-card p-6 mt-16">
      <h2 className="text-2xl font-bold mb-2"><T>Comments</T></h2>
      <p className="text-sm text-foreground/60 mb-6">
        <T>Share your thoughts—questions, requests, and feedback are all welcome.</T>
      </p>

      {isAuthenticated ? (
        <form onSubmit={handleSubmit} className="space-y-4">
          <p className="text-sm text-foreground/60">
            <T>Signed in as</T> <span className="font-semibold text-foreground">{session.username}</span>
          </p>
          <div>
            <label htmlFor="comment-message" className="block text-sm font-medium text-foreground/80 mb-1">
              <T>Comment</T>
            </label>
            <textarea
              id="comment-message"
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              className="field min-h-[120px]"
              maxLength={2000}
              placeholder={tr("What would you like to share?")}
              required
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="btn btn-sm btn-flow disabled:opacity-60"
          >
            <T>{submitting ? "Sending..." : "Post comment"}</T>
          </button>

          {error && <p role="alert" className="text-sm text-destructive"><T>{error}</T></p>}
          {success && <p role="status" className="text-sm text-primary">{success}</p>}
        </form>
      ) : (
        <div className="rounded-lg border border-border/50 bg-card border-dashed p-4 text-sm text-foreground/70">
          <p className="mb-3"><T>You need to be signed in to write a comment.</T></p>
          {loginUrl && (
            <a
              href={loginUrl}
              className="btn btn-sm btn-flow"
            >
              <T>Sign in with Discord</T>
            </a>
          )}
        </div>
      )}

      <div className="mt-8 space-y-4">
        {comments.length === 0 && <p className="text-foreground/60 text-sm"><T>No comments yet.</T></p>}
        {comments.map((comment) => (
          <div key={comment.id} className="rounded-lg border border-border/50 bg-card p-4">
            <div className="flex items-center justify-between mb-2">
              <p className="font-semibold">{comment.author}</p>
              <p className="text-xs text-foreground/60">
                {new Date(comment.createdAt).toLocaleDateString(undefined, {
                  day: "2-digit",
                  month: "short",
                  year: "numeric",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </p>
            </div>
            <p className="text-foreground/80 whitespace-pre-line text-sm leading-relaxed">{comment.body}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
