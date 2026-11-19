"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { CANCELLATION_COPY, type CancellationLanguage } from "@/lib/contract-cancellation-copy"
import { SUPPORT_EMAIL } from "@/lib/legal/company"

type State = "loading" | "idle" | "sending" | "done" | "donePending" | "invalid" | "gone" | "error"

/**
 * The link from the mail opens this page; nothing happens before the click
 * (mail scanners fetch links). The token comes from the fragment (#token=…,
 * never sent to the server) and is removed from the address bar right away.
 * The click sends it in a same-origin JSON POST.
 */
export function CancellationConfirmButton({ language }: { language: CancellationLanguage }) {
  const t = CANCELLATION_COPY[language].confirm
  const [token, setToken] = useState("")
  const [state, setState] = useState<State>("loading")

  // Reads the fragment only; no request here.
  useEffect(() => {
    const value = new URLSearchParams(window.location.hash.replace(/^#/, "")).get("token") ?? ""
    if (window.location.hash) window.history.replaceState(null, "", window.location.pathname + window.location.search)
    setToken(value)
    setState(value ? "idle" : "invalid")
  }, [])

  const confirm = async () => {
    setState("sending")
    try {
      const response = await fetch("/api/contract-cancellation/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      })
      if (response.ok) {
        const data = (await response.json().catch(() => ({}))) as { mail?: string }
        setState(data.mail === "pending" ? "donePending" : "done")
        return
      }
      setState(response.status === 410 ? "gone" : response.status === 403 ? "invalid" : "error")
    } catch {
      setState("error")
    }
  }

  return (
    <section aria-labelledby="cancellation-confirm" className="mx-auto max-w-2xl space-y-6">
      <h1 id="cancellation-confirm" className="text-4xl font-bold">
        {t.title}
      </h1>
      {state === "done" || state === "donePending" ? (
        <p role="status">{state === "done" ? t.done : t.donePending}</p>
      ) : state === "invalid" || state === "gone" || state === "error" ? (
        <p role="alert">
          {t[state]} {SUPPORT_EMAIL}.
        </p>
      ) : (
        <>
          <p className="text-foreground/80">{t.lead}</p>
          <Button type="button" size="lg" onClick={confirm} disabled={state !== "idle"}>
            {state === "sending" ? t.sending : t.button}
          </Button>
        </>
      )}
    </section>
  )
}
