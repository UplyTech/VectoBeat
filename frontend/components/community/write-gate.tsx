"use client"

import { useState, type ReactNode } from "react"
import Link from "next/link"
import type { Gate } from "@/lib/community/gate"
import { FORUM_RULES } from "@/lib/community/rules"
import { DISCORD_SERVER_URL } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { useCommunity } from "./use-community"

type Answer = { onServer: boolean; rules: boolean }

/** Sign in, be on our Discord server, agree to four short rules. After that it shows the form. */
export function WriteGate({ start, title, back, children }: { start: Gate; title: string; back: string; children: ReactNode }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [gate, setGate] = useState(start)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)

  const go = async (step: "check-server" | "rules") => {
    setBusy(true)
    setFailed(null)
    try {
      const answer = await ask<Answer>("/api/community/me", { method: "POST", data: { step } })
      if (step === "check-server" && !answer.onServer) setFailed(text({ en: "We cannot find you there yet. After joining it takes a few seconds.", de: "Wir finden dich dort noch nicht. Nach dem Beitreten dauert es ein paar Sekunden." }))
      else setGate(answer.rules ? "open" : "rules")
    } catch (error) {
      setFailed(problem(error))
    }
    setBusy(false)
  }

  if (gate === "open") return <>{children}</>
  return (
    <div>
      <h2 className="text-3xl font-extrabold">{title}</h2>
      {gate === "guest" && (
        <>
          <p className="mt-3 max-w-[52ch] text-lg text-foreground/75">{text({ en: "Everybody can read. To write, sign in with Discord and join our server there.", de: "Lesen können alle. Zum Schreiben meldest du dich mit Discord an und kommst dort auf unseren Server." })}</p>
          <Link href={`/login?next=${encodeURIComponent(back)}`} className="btn btn-flow mt-6">{text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}</Link>
        </>
      )}
      {gate === "server" && (
        <>
          <p className="mt-3 max-w-[52ch] text-lg text-foreground/75">{text({ en: "Only people from our Discord server write here. So we know each other, and spam stays out.", de: "Hier schreiben nur Leute von unserem Discord-Server. So kennt man sich, und Spam bleibt draußen." })}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <button type="button" disabled={busy} onClick={() => void go("check-server")} className="btn btn-flow disabled:opacity-60">{text({ en: "I am on the server", de: "Ich bin auf dem Server" })}</button>
            <a href={DISCORD_SERVER_URL} target="_blank" rel="noopener noreferrer" className="btn btn-line">{text({ en: "Join the server", de: "Dem Server beitreten" })}</a>
          </div>
        </>
      )}
      {gate === "rules" && (
        <>
          <p className="mt-3 text-lg text-foreground/75">{text({ en: "Four things before your first post.", de: "Vier Dinge vor deinem ersten Beitrag." })}</p>
          <ol className="mt-5 max-w-[60ch] space-y-3 text-lg">
            {FORUM_RULES.map((rule, index) => (
              <li key={index} className="grid grid-cols-[1.75rem_minmax(0,1fr)]">
                <span aria-hidden className="font-display font-extrabold text-primary">{index + 1}</span>
                <span><strong className="font-semibold">{text(rule.title)}</strong> <span className="text-foreground/75">{text(rule.body)}</span></span>
              </li>
            ))}
          </ol>
          <button type="button" disabled={busy} onClick={() => void go("rules")} className="btn btn-flow mt-6 disabled:opacity-60">{text({ en: "Fine with me", de: "Passt für mich" })}</button>
        </>
      )}
      {failed && <p role="alert" className="mt-4 text-amber-300">{failed}</p>}
    </div>
  )
}
