"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { COOKIE_BANNER_COPY } from "@/lib/cookie-banner-copy"
import { CountrySelect } from "@/components/site/country-select"
import { LanguageSwitch } from "@/components/site/language-switch"
import { legalHref, useText, useUiLanguage } from "@/lib/ui-language"
import { OPEN_CONSENT_EVENT } from "@/lib/consent"
import { writeConsentCookie, syncConsent, defaultConsent, readConsentCookie, type ConsentPreferences } from "./cookie-banner/consent"
import type { SessionInfo } from "./cookie-banner/shared"
import { useConsentSteps } from "./cookie-banner/use-consent-steps"
import { useFirstQuestion } from "./cookie-banner/use-first-question"

declare global {
  interface Window {
    __vectobeatConsent?: ConsentPreferences
  }
}

export function CookieBanner() {
  const [visible, setVisible] = useState(false)
  const box = useRef<HTMLElement>(null)
  // Set when the question was opened by hand: the focus moves in and later back to that button.
  const opener = useRef<HTMLElement | null>(null)
  const uiLanguage = useUiLanguage()
  const text = useText()
  const copy = text(COOKIE_BANNER_COPY)
  const [mounted, setMounted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [syncError, setSyncError] = useState(false)
  const [sessionInfo, setSessionInfo] = useState<SessionInfo | null>(null)

  const { pushProfileConsentRef, enforceConsent, revokeConsent, pushProfileConsent } = useConsentSteps(sessionInfo, setSyncError)

  useFirstQuestion({ setSessionInfo, pushProfileConsentRef, enforceConsent, revokeConsent, setVisible, setMounted })

  // "Cookie settings" in the footer reopens the banner. Showing it changes
  // nothing; the stored choice only changes when the visitor picks a button.
  useEffect(() => {
    const handleOpen = () => {
      setSyncError(false)
      opener.current = document.activeElement as HTMLElement | null
      setVisible(true)
      window.requestAnimationFrame(() => box.current?.focus())
    }
    document.addEventListener(OPEN_CONSENT_EVENT, handleOpen)
    return () => document.removeEventListener(OPEN_CONSENT_EVENT, handleOpen)
  }, [])

  const close = () => {
    setVisible(false)
    opener.current?.focus({ preventScroll: true })
    opener.current = null
  }

  async function commitConsent(next: ConsentPreferences) {
    setSaving(true)
    setSyncError(false)

    const synced = await pushProfileConsent(next.analytics)
    if (synced.ok) {
      writeConsentCookie(next, { serverUpdatedAt: synced.serverUpdatedAt })
      enforceConsent(next)
      close()
    } else if (!next.analytics) {
      // Not saved, so nothing is stored and the banner stays open. A decline
      // still applies for this page view: nothing is measured until it is saved.
      syncConsent(defaultConsent)
    }

    setSaving(false)
  }

  const handleDeclineAll = () => void commitConsent({ analytics: false })
  const handleAcceptAll = () => void commitConsent({ analytics: true })

  if (!mounted || !visible) {
    return null
  }

  return (
    <section
      ref={box}
      tabIndex={-1}
      data-cookie-question
      aria-labelledby="cookie-question"
      // Escape only puts away a question that already has an answer.
      onKeyDown={(event) => event.key === "Escape" && readConsentCookie() && close()}
      className="panel fixed inset-x-3 bottom-3 z-50 bg-card p-5 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:w-[26rem] sm:p-6"
    >
      {/* The first visit also settles language and country, in the same small window. */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <LanguageSwitch />
        <CountrySelect className="min-w-0 flex-1" />
      </div>
      <p id="cookie-question" className="font-display text-xl font-extrabold">{copy.title}</p>
      <p className="mt-2 text-foreground/75">{copy.intro}</p>
      <details className="mt-2 text-sm text-foreground/65">
        <summary className="cursor-pointer py-1 font-semibold text-foreground/85">{text({ en: "What exactly is counted", de: "Was genau gezählt wird" })}</summary>
        <p className="mt-1">{copy.details}</p>
      </details>
      <p className="mt-1 text-sm text-foreground/65">
        {copy.change}{" "}
        <Link href={legalHref("/privacy", uiLanguage)} className="text-primary underline underline-offset-4">
          {copy.privacyLink}
        </Link>
      </p>
      {syncError && (
        <p className="mt-3 font-medium text-destructive" role="alert">
          {copy.syncError}
        </p>
      )}
      {/* Both answers look the same on purpose: saying no must be as easy as saying yes. */}
      <div className="mt-5 grid grid-cols-2 gap-3">
        <button type="button" onClick={handleDeclineAll} disabled={saving} className="btn btn-line">
          {copy.decline}
        </button>
        <button type="button" onClick={handleAcceptAll} disabled={saving} className="btn btn-line">
          {copy.accept}
        </button>
      </div>
    </section>
  )
}
