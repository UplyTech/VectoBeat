"use client"

import { T } from "@/components/site/t"
import { useState } from "react"
import { apiClient } from "@/lib/api-client"
import { useText } from "@/lib/ui-language"

type NewsletterCopy = {
  label: string
  title: string
  description: string
  namePlaceholder: string
  emailPlaceholder: string
  submitIdle: string
  submitLoading: string
  success: string
  error: string
}

interface NewsletterSignupProps {
  copy?: NewsletterCopy
}

export function NewsletterSignup({ copy }: NewsletterSignupProps) {
  const text = useText()
  const [email, setEmail] = useState("")
  const [name, setName] = useState("")
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle")
  const [message, setMessage] = useState<string | null>(null)

  const resolvedCopy: NewsletterCopy =
    copy ?? {
      label: "Newsletter",
      title: text({ en: "News by mail", de: "Neues per Mail" }),
      description: text({ en: "New features, outages and what comes next. At most one mail a week.", de: "Neue Funktionen, Störungen und was als Nächstes kommt. Höchstens eine Mail pro Woche." }),
      namePlaceholder: text({ en: "Name (optional)", de: "Name (freiwillig)" }),
      emailPlaceholder: text({ en: "you@server.com", de: "du@server.de" }),
      submitIdle: text({ en: "Subscribe", de: "Abonnieren" }),
      submitLoading: text({ en: "Sending …", de: "Wird gesendet …" }),
      success: text({ en: "Almost done: we sent you a mail. Confirm with the link in it, otherwise nothing happens.", de: "Fast fertig: Wir haben dir eine Mail geschickt. Bestätige mit dem Link darin, sonst passiert nichts." }),
      error: text({ en: "That did not work. Please try again in a moment.", de: "Das hat nicht geklappt. Versuch es gleich noch einmal." }),
    }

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
      setMessage(error instanceof Error ? error.message : resolvedCopy.error)
    }
  }

  return (
    <div className="rounded-lg border border-border/50 bg-card p-8">
      <h2 className="text-4xl font-extrabold sm:text-5xl mb-2"><T>{resolvedCopy.title}</T></h2>
      <p className="text-foreground/70 mb-6"><T>{resolvedCopy.description}</T></p>
      <form className="grid md:grid-cols-3 gap-4" onSubmit={handleSubmit}>
        <input aria-label={text({ en: "Name (optional)", de: "Name (freiwillig)" })}
          autoComplete="name"
          type="text"
          placeholder={resolvedCopy.namePlaceholder}
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="field"
        />
        <input aria-label={text({ en: "Email", de: "E-Mail" })}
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
        <T>We send a confirmation mail first, and every issue has an unsubscribe link. Details are in the{" "}</T>
        <a href="/privacy#emails" className="underline hover:text-foreground">
          <T>privacy policy</T>
        </a>
        .
      </p>
      {message && (
        <p role={status === "error" ? "alert" : "status"} className={`text-sm mt-3 ${status === "error" ? "text-destructive" : "text-foreground/70"}`}><T>{message}</T></p>
      )}
    </div>
  )
}
