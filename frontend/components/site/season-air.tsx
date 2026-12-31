"use client"

import type { CSSProperties } from "react"
import { usePathname } from "next/navigation"
import { useCalm } from "@/lib/hooks/useCalm"
import { useSeason } from "@/lib/hooks/useSeason"

const APP = /^\/(control-panel|account|two-factor|welcome|s)(\/|$)/
const FLAKES = Array.from({ length: 16 }, (_, i) => ({ left: (i * 61 + 7) % 100, size: 3 + ((i * 7) % 4), seconds: 15 + ((i * 11) % 12), delay: -((i * 29) % 27), drift: ((i * 43) % 16) - 8 }))
const BATS = [{ top: 16, size: 38, seconds: 34, delay: -4 }, { top: 27, size: 24, seconds: 47, delay: -30 }, { top: 9, size: 18, seconds: 58, delay: -51 }]

/** Behind the public pages: a little snow in winter, three bats at Halloween, slow paper strips when there is something to celebrate. */
export function SeasonAir() {
  const season = useSeason()
  const calm = useCalm()
  const path = usePathname() ?? ""
  if (!season || calm || APP.test(path)) return null
  if (season.id === "halloween") {
    return BATS.map((bat) => (
      <span key={bat.top} className="season-fly absolute left-0" style={{ top: `${bat.top}%`, animationDuration: `${bat.seconds}s`, animationDelay: `${bat.delay}s` }}>
        <svg viewBox="0 0 60 28" width={bat.size} className="season-flap" fill="#3a1f6b">
          <path d="M30 9 L27 3 L28 9 C20 2 10 1 0 6 C6 8 8 12 8 17 C12 13 16 14 19 19 C21 15 25 16 30 25 C35 16 39 15 41 19 C44 14 48 13 52 17 C52 12 54 8 60 6 C50 1 40 2 32 9 L33 3 Z" />
        </svg>
      </span>
    ))
  }
  const winter = season.id === "winter"
  const colours = ["#ff8a1e", "#a874ff", "#f3e3c8"]
  return FLAKES.map((flake, i) => (
    <span
      key={i}
      className="season-fall absolute -top-4"
      style={{ left: `${flake.left}%`, width: winter ? flake.size : 5, height: winter ? flake.size : 13, borderRadius: winter ? "50%" : 1, background: winter ? "#fff" : colours[i % 3], opacity: winter ? 0.4 : 0.5, animationDuration: `${flake.seconds}s`, animationDelay: `${flake.delay}s`, "--drift": `${flake.drift}vw`, "--turn": winter ? "0deg" : "720deg" } as CSSProperties}
    />
  ))
}
