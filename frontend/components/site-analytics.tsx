"use client"

import { usePathname } from "next/navigation"
import { useCallback, useEffect } from "react"
import { apiClient } from "@/lib/api-client"

declare global {
  interface Window {
    __vectobeatConsent?: {
      analytics: boolean
    }
  }
}

const hasAnalyticsConsent = () => typeof window !== "undefined" && window.__vectobeatConsent?.analytics

export function SiteAnalyticsTracker() {
  const pathname = usePathname()

  const track = useCallback(() => {
    if (typeof window === "undefined" || !hasAnalyticsConsent()) {
      return
    }
    // Path only (R6-3): query strings can carry tokens or personal data.
    const referrer = document.referrer ? document.referrer.split(/[?#]/)[0] : null
    const payload = { path: pathname, referrer }
    const url = "/api/metrics/track"
    try {
      if (navigator.sendBeacon) {
        const blob = new Blob([JSON.stringify(payload)], { type: "application/json" })
        navigator.sendBeacon(url, blob)
      } else {
        // Use apiClient for the fallback fetch
        void apiClient(url, {
          method: "POST",
          data: payload,
          keepalive: true,
        })
      }
    } catch (error) {
      console.warn("[VectoBeat] Failed to record page view:", error)
    }
  }, [pathname])

  useEffect(() => {
    track()
  }, [track])

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<{ analytics: boolean }>).detail
      if (detail?.analytics) {
        track()
      }
    }
    document.addEventListener("vectobeat:consent", handler)
    return () => document.removeEventListener("vectobeat:consent", handler)
  }, [track])

  return null
}
