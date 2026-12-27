"use client"

import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useText } from "@/lib/ui-language"
import { useCommunity } from "./use-community"

const DONE = "profile_question"
/** Here it would be in the way: signing in, setting up a server, legal texts and leaving mails. */
const QUIET = /^\/(login|profile\/edit|two-factor|welcome|privacy|terms|imprint|widerrufsbelehrung|vertraege-kuendigen|community\/mails|newsletter|plan-notice|maintenance)/

const remember = () => {
  try {
    window.localStorage.setItem(DONE, "1")
  } catch {
    // Without storage the server still knows the answer.
  }
}

/** One question after the first sign-in. Closing it answers nothing, and the profile stays hidden (Art. 25 GDPR). */
export function ProfileQuestion() {
  const text = useText()
  const pathname = usePathname() ?? "/"
  const { ask, problem } = useCommunity()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const quiet = QUIET.test(pathname)

  useEffect(() => {
    if (quiet) return
    let stale = false
    try {
      // Not before the cookie question is answered, one thing after the other.
      if (!window.localStorage.getItem("discord_user_id") || window.localStorage.getItem(DONE) || !window.localStorage.getItem("vectobeat_cookie_consent") || window.sessionStorage.getItem(DONE)) return
    } catch {
      return
    }
    ask<{ profileAsked: boolean }>("/api/community/me")
      .then(({ profileAsked }) => {
        if (stale) return
        if (profileAsked) remember()
        else setOpen(true)
      })
      .catch(() => undefined)
    return () => {
      stale = true
    }
  }, [ask, quiet])

  const later = (next: boolean) => {
    setOpen(next)
    if (next) return
    try {
      window.sessionStorage.setItem(DONE, "1")
    } catch {
      // Then it asks again on the next page.
    }
  }
  const answer = async (on: boolean) => {
    setBusy(true)
    setFailed(null)
    try {
      await ask("/api/community/me", { method: "POST", data: { step: "profile", on } })
      remember()
      setOpen(false)
    } catch (error) {
      setFailed(problem(error))
    }
    setBusy(false)
  }

  if (quiet) return null
  return (
    <Dialog open={open} onOpenChange={later}>
      {/* The focus goes to the question. On one of the two buttons it would look like advice. */}
      <DialogContent
        tabIndex={-1}
        className="focus:outline-none"
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          ;(event.currentTarget as HTMLElement | null)?.focus()
        }}
      >
        <DialogHeader>
          <DialogTitle className="font-display text-2xl font-extrabold">{text({ en: "Show your profile or hide it?", de: "Dein Profil zeigen oder verstecken?" })}</DialogTitle>
          <DialogDescription className="text-base text-foreground/80">{text({ en: "Everybody could see your name, your picture, your achievements and whatever you put there. You can change it at any time in your account.", de: "Sehen könnten alle deinen Namen, dein Bild, deine Erfolge und was du dazustellst. Ändern kannst du das jederzeit in deinem Konto." })}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <button type="button" disabled={busy} onClick={() => void answer(true)} className="btn btn-lg btn-line disabled:opacity-60">{text({ en: "Show", de: "Zeigen" })}</button>
          <button type="button" disabled={busy} onClick={() => void answer(false)} className="btn btn-lg btn-line disabled:opacity-60">{text({ en: "Hide", de: "Verstecken" })}</button>
        </div>
        {failed && <p role="alert" className="text-amber-300">{failed}</p>}
      </DialogContent>
    </Dialog>
  )
}
