"use client"

import { useState, type FormEvent } from "react"
import Link from "next/link"
import { Check } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useText } from "@/lib/ui-language"

type Words = { en: string; de: string }
type Extra = { name: string; label: Words; options?: Words[]; placeholder?: Words }

/** Form without sign-in. The request lands in the admin area under Contacts. */
export function InquiryForm({ topic, subject, extras = [], message, button }: { topic: string; subject: string; extras?: Extra[]; message: { label: Words; placeholder: Words }; button: Words }) {
  const text = useText()
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle")

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    const value = (name: string) => String(data.get(name) ?? "").trim()
    setState("sending")
    try {
      const details = extras.map((extra) => `${extra.label.en}: ${value(extra.name) || "-"}`)
      await apiClient("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: value("name"), email: value("email"), company: value("company"), topic, subject, priority: "normal", message: [...details, "", value("message")].join("\n").trim() }),
      })
      form.reset()
      setState("sent")
    } catch (error) {
      console.error("[VectoBeat] Inquiry failed:", error)
      setState("failed")
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="rounded-xl border border-emerald-400/50 bg-emerald-400/8 p-8">
        <Check size={34} className="text-emerald-400" />
        <p className="font-display mt-4 text-3xl font-extrabold">{text({ en: "It is with us.", de: "Ist angekommen." })}</p>
        <p className="mt-2 text-lg text-foreground/75">{text({ en: "We usually reply by email within 2 working days.", de: "Wir antworten meist innerhalb von 2 Werktagen per E-Mail." })}</p>
      </div>
    )
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="grid gap-5 rounded-xl border border-border bg-card p-6 sm:grid-cols-2 sm:p-8">
      <label className="grid content-start gap-1.5 font-medium">
        {text({ en: "Name", de: "Name" })}
        <input name="name" required maxLength={80} autoComplete="name" className="field" />
      </label>
      <label className="grid content-start gap-1.5 font-medium">
        {text({ en: "Email", de: "E-Mail" })}
        <input name="email" type="email" required maxLength={190} autoComplete="email" className="field" />
      </label>
      <label className="grid content-start gap-1.5 font-medium">
        {text({ en: "Server or organisation", de: "Server oder Organisation" })}
        <input name="company" maxLength={120} autoComplete="organization" className="field" />
      </label>
      {extras.map((extra) => (
        <label key={extra.name} className="grid content-start gap-1.5 font-medium">
          {text(extra.label)}
          {extra.options ? (
            <select name={extra.name} className="field">
              {extra.options.map((option) => (
                <option key={option.en} value={option.en}>
                  {text(option)}
                </option>
              ))}
            </select>
          ) : (
            <input name={extra.name} maxLength={200} placeholder={extra.placeholder && text(extra.placeholder)} className="field" />
          )}
        </label>
      ))}
      <label className="grid gap-1.5 font-medium sm:col-span-2">
        {text(message.label)}
        <textarea name="message" required minLength={10} maxLength={1500} rows={5} placeholder={text(message.placeholder)} className="field" />
      </label>
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 sm:col-span-2">
        <button type="submit" disabled={state === "sending"} className="btn btn-lg btn-flow disabled:opacity-60">
          {state === "sending" ? text({ en: "Sending …", de: "Wird gesendet …" }) : text(button)}
        </button>
        <Link href="/privacy" className="text-foreground/60 underline underline-offset-4 hover:text-foreground">
          {text({ en: "What happens to these details", de: "Was mit den Angaben passiert" })}
        </Link>
      </div>
      {state === "failed" && (
        <p role="alert" className="text-red-400 sm:col-span-2">
          {text({ en: "That did not go through. Please try again or write to support@uplytech.de.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal oder schreib an support@uplytech.de." })}
        </p>
      )}
    </form>
  )
}
