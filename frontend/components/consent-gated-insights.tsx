"use client"

import { useEffect, useState } from "react"
import { Analytics } from "@vercel/analytics/next"
import { SpeedInsights } from "@vercel/speed-insights/next"

export const hasAnalyticsConsentNow = () =>
  typeof window !== "undefined" && window.__vectobeatConsent?.analytics === true

// Checked on every event: once loaded, the scripts stay in the page, so a
// later revocation must still stop them from sending anything.
export const dropWithoutConsent = <T,>(event: T): T | null => (hasAnalyticsConsentNow() ? event : null)

/**
 * Vercel Analytics and Speed Insights load only after the visitor allowed
 * analytics in the cookie banner (TDDDG § 25: no access to the end device
 * for non-essential purposes before consent).
 */
export function ConsentGatedInsights() {
  const [allowed, setAllowed] = useState(false)

  useEffect(() => {
    const sync = () => setAllowed(hasAnalyticsConsentNow())
    sync()
    document.addEventListener("vectobeat:consent", sync)
    return () => document.removeEventListener("vectobeat:consent", sync)
  }, [])

  if (!allowed) return null

  return (
    <>
      <Analytics beforeSend={dropWithoutConsent} />
      <SpeedInsights beforeSend={dropWithoutConsent} />
    </>
  )
}
