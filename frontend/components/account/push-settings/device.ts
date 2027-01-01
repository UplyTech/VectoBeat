/** What this device can do. */
import type { PushDevice, Wants } from "@/lib/push/devices"

export const PATH = "/api/account/push"
export const NOTHING: Wants = { next: false, bot: false, support: false, evening: false }
export type Answer = { devices: PushDevice[]; publicKey: string | null }
export type Server = { id: string; name: string }

/** Why this browser cannot take messages. */
export type Hurdle = "unsupported" | "home-screen" | "blocked" | null

export const hurdleOf = (): Hurdle => {
  const iPhone = /iPhone|iPad/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return iPhone ? "home-screen" : "unsupported"
  return Notification.permission === "denied" ? "blocked" : null
}

export const sha256 = async (value: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))].map((byte) => byte.toString(16).padStart(2, "0")).join("")
export const bytes = (base64url: string) => Uint8Array.from(atob(base64url.replace(/-/g, "+").replace(/_/g, "/")), (letter) => letter.charCodeAt(0))
