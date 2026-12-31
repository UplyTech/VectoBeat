"use client"

import { useState } from "react"
import { coverPath } from "@/lib/cover-path"
import { TINTS } from "@/lib/tints"
import { cn } from "@/lib/utils"

const hash = (text: string) => [...text].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7)
export const tintOf = (title: string) => TINTS[hash(title) % TINTS.length]
/** Both colours of the drawn label. */
export const tintsOf = (title: string) => [TINTS[hash(title) % TINTS.length], TINTS[(hash(title) >> 4) % TINTS.length]]

/** Artwork of a song, or a small record label drawn from its title. */
export function Cover({ title, url, className }: { title: string; url?: string | null; className?: string }) {
  const [broken, setBroken] = useState<string | null>(null)
  const path = coverPath(url)
  if (path && path !== broken) {
    // eslint-disable-next-line @next/next/no-img-element -- already small, and /cover keeps it for a day
    return <img src={path} alt="" onError={() => setBroken(path)} className={cn("size-12 shrink-0 rounded-md object-cover", className)} />
  }
  const seed = hash(title)
  const tint = TINTS[seed % TINTS.length]
  const other = TINTS[(seed >> 4) % TINTS.length]
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={cn("size-12 shrink-0 rounded-md", className)} style={{ background: "#17131c" }}>
      <circle cx="24" cy="24" r="19" fill={tint} />
      <path d={`M24 24 L${24 + 19 * Math.cos(seed)} ${24 + 19 * Math.sin(seed)} A19 19 0 0 1 ${24 + 19 * Math.cos(seed + 1.9)} ${24 + 19 * Math.sin(seed + 1.9)} Z`} fill={other} opacity=".85" />
      <circle cx="24" cy="24" r="7" fill="#17131c" />
      <circle cx="24" cy="24" r="1.8" fill="#fff" />
    </svg>
  )
}
