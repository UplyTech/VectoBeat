"use client"

import { useState, type FormEvent } from "react"
import { Star } from "lucide-react"
import { useRouter } from "next/navigation"
import { useCommunity } from "@/components/community/use-community"
import type { ownReview } from "@/lib/reviews"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

type Own = Awaited<ReturnType<typeof ownReview>>

export function ReviewForm({ name, own }: { name: string; own: Own }) {
  const text = useText()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [rating, setRating] = useState(own?.rating ?? 0)
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed" | "stars">("idle")
  const [failed, setFailed] = useState("")

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!rating) return setState("stars")
    const data = Object.fromEntries(new FormData(event.currentTarget))
    setState("sending")
    try {
      await ask("/api/reviews", { method: "POST", data: { ...data, rating, consent: data.consent === "on" } })
      setState("sent")
    } catch (error) {
      setFailed(problem(error))
      setState("failed")
    }
  }
  const remove = async () => {
    try {
      await ask("/api/reviews", { method: "DELETE" })
      setRating(0)
      setState("idle")
      router.refresh()
    } catch (error) {
      setFailed(problem(error))
      setState("failed")
    }
  }

  if (state === "sent") {
    return (
      <div role="status" className="rounded-xl border border-emerald-400/50 bg-emerald-400/8 p-8">
        <p className="font-display text-3xl font-extrabold">{text({ en: "Thank you.", de: "Danke dir." })}</p>
        <p className="mt-2 text-lg text-foreground/75">{text({ en: "We read it, check that it is about VectoBeat, and then put it here.", de: "Wir lesen sie, prüfen, ob sie von VectoBeat handelt, und stellen sie dann hier ein." })}</p>
      </div>
    )
  }

  return (
    <form onSubmit={(event) => void submit(event)} className="grid gap-5 rounded-xl border border-border bg-card p-6 sm:grid-cols-2 sm:p-8">
      {own && (
        <div className="text-lg sm:col-span-2">
          <p>{own.status === "published" ? text({ en: "Your review is published. If you change it, we read it again first.", de: "Deine Bewertung ist veröffentlicht. Änderst du sie, lesen wir sie zuerst noch einmal." }) : own.status === "waiting" ? text({ en: "We have your review and read it soon. You can still change it.", de: "Wir haben deine Bewertung und lesen sie bald. Ändern kannst du sie noch." }) : text({ en: `We did not publish your review: ${own.refusal} You can change it.`, de: `Deine Bewertung haben wir nicht veröffentlicht: ${own.refusal} Du kannst sie ändern.` })}</p>
          <button type="button" onClick={() => void remove()} className="btn btn-sm btn-line mt-3">{text({ en: "Delete my review", de: "Meine Bewertung löschen" })}</button>
        </div>
      )}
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
        <textarea name="message" required minLength={20} maxLength={1200} rows={5} defaultValue={own?.message} placeholder={text({ en: "What do you use the bot for? What works, what annoys you?", de: "Wofür nutzt du den Bot? Was klappt, was nervt?" })} className="field" />
      </label>
      <label className="grid gap-1.5 font-medium">
        {text({ en: "Name shown with it", de: "Name, der dabeisteht" })}
        <input name="name" required maxLength={60} defaultValue={own?.name ?? name} className="field" />
      </label>
      <label className="grid gap-1.5 font-medium">
        {text({ en: "Server (optional)", de: "Server (freiwillig)" })}
        <input name="server" maxLength={80} defaultValue={own?.server ?? ""} className="field" />
      </label>
      <label className="flex items-start gap-3 text-foreground/80 sm:col-span-2">
        <input name="consent" type="checkbox" required className="mt-1 size-4 accent-primary" />
        {text({ en: "You may show my name, server and text on this website. I can take that back here at any time.", de: "Ihr dürft Name, Server und Text auf dieser Website zeigen. Das kann ich hier jederzeit zurücknehmen." })}
      </label>
      <button type="submit" disabled={state === "sending"} className="btn btn-lg btn-flow justify-self-start disabled:opacity-60">
        {state === "sending" ? text({ en: "Sending …", de: "Wird gesendet …" }) : text({ en: "Send review", de: "Bewertung senden" })}
      </button>
      {state === "failed" && <p role="alert" className="text-amber-300 sm:col-span-2">{failed}</p>}
    </form>
  )
}
