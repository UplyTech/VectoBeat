"use client"

import { useState } from "react"
import { apiClient } from "@/lib/api-client"
import { NEWSLETTER_COPY, type NewsletterCopy } from "@/lib/newsletter-copy"
import { legalHref, useText, useUiLanguage } from "@/lib/ui-language"

interface NewsletterSignupProps {
  copy?: NewsletterCopy
}

export function NewsletterSignup({ copy }: NewsletterSignupProps) {
  const text = useText()
  const uiLanguage = useUiLanguage()
  const [email, setEmail] = useState("")
  const [name, setName] = useState("")
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle")
  const [message, setMessage] = useState<string | null>(null)

  const resolvedCopy: NewsletterCopy = copy ?? text(NEWSLETTER_COPY)

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!email) return
    setStatus("loading")
    setMessage(null)
    try {
      await apiClient("/api/newsletter/subscribe", {
        method: "POST",
        body: JSON.stringify({ email, name }),
      })
      setStatus("success")
      setMessage(resolvedCopy.success)
      setEmail("")
      setName("")
    } catch (error) {
      console.error("Newsletter subscribe failed:", error)
      setStatus("error")
      setMessage(resolvedCopy.error)
    }
  }

  return (
    <div className="rounded-lg border border-border/50 bg-card p-8" lang={uiLanguage}>
      <h2 className="text-4xl font-extrabold sm:text-5xl mb-2">{resolvedCopy.title}</h2>
      <p className="text-foreground/70 mb-6">{resolvedCopy.description}</p>
      <form className="grid md:grid-cols-3 gap-4" onSubmit={handleSubmit}>
        <input aria-label={resolvedCopy.nameLabel}
          autoComplete="name"
          type="text"
          placeholder={resolvedCopy.namePlaceholder}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="field"
        />
        <input aria-label={resolvedCopy.emailLabel}
          autoComplete="email"
          type="email"
          placeholder={resolvedCopy.emailPlaceholder}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="field"
        />
        <button
          type="submit"
          disabled={status === "loading"}
          className="btn btn-flow disabled:opacity-60 md:col-span-1"
        >
          {status === "loading" ? resolvedCopy.submitLoading : resolvedCopy.submitIdle}
        </button>
      </form>
      <p className="text-xs text-foreground/60 mt-3">
        {resolvedCopy.noteBefore}
        <a href={`${legalHref("/privacy", uiLanguage)}#emails`} className="underline hover:text-foreground">
          {resolvedCopy.privacyLink}
        </a>
        {resolvedCopy.noteAfter}
      </p>
      {message && (
        <p role={status === "error" ? "alert" : "status"} className={`text-sm mt-3 ${status === "error" ? "text-destructive" : "text-foreground/70"}`}>{message}</p>
      )}
    </div>
  )
}
