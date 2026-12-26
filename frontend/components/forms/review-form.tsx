"use client"

import { useState, type FormEvent } from "react"
import { Star } from "lucide-react"
import { apiClient } from "@/lib/api-client"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

export function ReviewForm() {
  const text = useText()
  const [rating, setRating] = useState(0)
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed" | "stars">("idle")

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!rating) return setState("stars")
    const data = Object.fromEntries(new FormData(event.currentTarget))
    setState("sending")
    try {
      await apiClient("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...data, rating, consent: data.consent === "on" }) })
      setState("sent")
    } catch (error) {
      console.error("[VectoBeat] Review failed:", error)
      setState("failed")
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="rounded-xl border border-emerald-400/50 bg-emerald-400/8 p-8">
        <p className="font-display text-3xl font-extrabold">{text({ en: "Thank you!", de: "Danke dir!" })}</p>
        <p className="mt-2 text-lg text-foreground/75">{text({ en: "We read it, check that it is about VectoBeat, and then put it here.", de: "Wir lesen sie, prüfen, ob sie von VectoBeat handelt, und stellen sie dann hier ein." })}</p>
      </div>
    )
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="grid gap-5 rounded-xl border border-border bg-card p-6 sm:grid-cols-2 sm:p-8">
      <fieldset className="sm:col-span-2">
        <legend className="font-medium">{text({ en: "How does it run for you?", de: "Wie läuft es bei dir?" })}</legend>
        <div className="mt-2 flex gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={rating === value}
              aria-label={text({ en: `${value} of 5 stars`, de: `${value} von 5 Sternen` })}
              onClick={() => {
                setRating(value)
                setState("idle")
              }}
              className={cn("p-1.5 transition-colors", value <= rating ? "text-primary" : "text-foreground/45 hover:text-foreground/70")}
            >
              <Star size={34} fill={value <= rating ? "currentColor" : "none"} />
            </button>
          ))}
        </div>
        {state === "stars" && <p role="alert" className="mt-1 text-red-400">{text({ en: "Please pick the stars first.", de: "Bitte wähle zuerst die Sterne." })}</p>}
      </fieldset>
      <label className="grid gap-1.5 font-medium sm:col-span-2">
        {text({ en: "In your own words", de: "In deinen Worten" })}
        <textarea name="message" required minLength={20} maxLength={600} rows={5} placeholder={text({ en: "What do you use the bot for? What works, what annoys you?", de: "Wofür nutzt du den Bot? Was klappt, was nervt?" })} className="field" />
      </label>
      <label className="grid gap-1.5 font-medium">
        {text({ en: "Name shown with it", de: "Name, der dabeisteht" })}
        <input name="name" required maxLength={60} autoComplete="name" className="field" />
      </label>
      <label className="grid gap-1.5 font-medium">
        {text({ en: "Server (optional)", de: "Server (freiwillig)" })}
        <input name="server" maxLength={80} className="field" />
      </label>
      <label className="grid gap-1.5 font-medium sm:col-span-2">
        {text({ en: "Email, only for questions, never shown", de: "E-Mail, nur für Rückfragen, wird nie gezeigt" })}
        <input name="email" type="email" required maxLength={190} autoComplete="email" className="field" />
      </label>
      <label className="flex items-start gap-3 text-foreground/80 sm:col-span-2">
        <input name="consent" type="checkbox" required className="mt-1 size-4 accent-primary" />
        {text({ en: "You may show my name, server and text on this website. I can take that back by email at any time.", de: "Ihr dürft Name, Server und Text auf dieser Website zeigen. Das kann ich jederzeit per E-Mail zurücknehmen." })}
      </label>
      <button type="submit" disabled={state === "sending"} className="btn btn-lg btn-flow justify-self-start disabled:opacity-60">
        {state === "sending" ? text({ en: "Sending …", de: "Wird gesendet …" }) : text({ en: "Send review", de: "Bewertung senden" })}
      </button>
      {state === "failed" && <p role="alert" className="text-red-400 sm:col-span-2">{text({ en: "That did not go through. Please try again.", de: "Das hat nicht geklappt. Bitte versuch es noch einmal." })}</p>}
    </form>
  )
}
