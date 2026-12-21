"use client"

import { useState } from "react"
import { apiClient } from "@/lib/api-client"
import { NEWSLETTER_COPY, type NewsletterCopy } from "@/lib/newsletter-copy"
import { legalHref, useUiLanguage } from "@/lib/ui-language"

interface NewsletterSignupProps {
  copy?: NewsletterCopy
}

export function NewsletterSignup({ copy }: NewsletterSignupProps) {
  const [email, setEmail] = useState("")
  const [name, setName] = useState("")
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle")
  const [message, setMessage] = useState<string | null>(null)
  const uiLanguage = useUiLanguage()
  const resolvedCopy: NewsletterCopy = copy ?? NEWSLETTER_COPY[uiLanguage]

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
    <div className="rounded-xl border border-border/50 bg-card/40 p-8" lang={uiLanguage}>
      <p className="text-xs uppercase tracking-[0.4em] text-foreground/60 mb-2">{resolvedCopy.label}</p>
      <h2 className="text-3xl font-bold mb-2">{resolvedCopy.title}</h2>
      <p className="text-foreground/70 mb-6">{resolvedCopy.description}</p>
      <form className="grid md:grid-cols-3 gap-4" onSubmit={handleSubmit}>
        <input
          type="text"
          aria-label={resolvedCopy.nameLabel}
          autoComplete="name"
          placeholder={resolvedCopy.namePlaceholder}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="px-4 py-3 rounded-lg bg-background border border-border/50 focus:border-primary/50 outline-none text-sm md:col-span-1"
        />
        <input
          type="email"
          aria-label={resolvedCopy.emailLabel}
          autoComplete="email"
          placeholder={resolvedCopy.emailPlaceholder}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="px-4 py-3 rounded-lg bg-background border border-border/50 focus:border-primary/50 outline-none text-sm md:col-span-1"
        />
        <button
          type="submit"
          disabled={status === "loading"}
          className="px-4 py-3 rounded-lg bg-primary text-primary-foreground font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60 md:col-span-1"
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
        <p role="status" className={`text-sm mt-3 ${status === "error" ? "text-destructive" : "text-foreground/70"}`}>
          {message}
        </p>
      )}
    </div>
  )
}
