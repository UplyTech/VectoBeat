"use client"

import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { RecordLoader } from "./record-loader"

type Phase = "away" | "in" | "out"
const APP = /^\/(control-panel|account|two-factor|welcome)/

/**
 * Between two pages a record sleeve slides across. It covers the time the next page needs,
 * and the record on it starts turning when that takes longer. Work areas change at once.
 */
export function Sleeve() {
  const pathname = usePathname()
  const [phase, setPhase] = useState<Phase>("away")
  const from = useRef(pathname)
  const since = useRef(0)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const click = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
      const anchor = (event.target as Element | null)?.closest?.("a")
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return
      const url = new URL(anchor.href, window.location.href)
      if (url.origin !== window.location.origin || url.pathname === window.location.pathname || url.pathname.startsWith("/api")) return
      if (APP.test(url.pathname) || APP.test(window.location.pathname)) return
      since.current = performance.now()
      setPhase("in")
    }
    // After the links' own handlers, so that a prevented click stays prevented for us as well.
    window.addEventListener("click", click, { capture: true })
    return () => window.removeEventListener("click", click, { capture: true })
  }, [])

  // The new page is there: let the sleeve finish its way in, then slide off.
  useEffect(() => {
    if (from.current === pathname) return
    from.current = pathname
    const rest = Math.max(0, 230 - (performance.now() - since.current))
    const leave = window.setTimeout(() => setPhase((now) => (now === "in" ? "out" : now)), rest)
    return () => window.clearTimeout(leave)
  }, [pathname])

  useEffect(() => {
    if (phase === "away") return
    // "in" ends by itself if a page never arrives.
    const timer = window.setTimeout(() => setPhase("away"), phase === "in" ? 9000 : 420)
    return () => window.clearTimeout(timer)
  }, [phase])

  if (phase === "away") return null
  return (
    <div aria-hidden className={`sleeve sleeve-${phase} pointer-events-none fixed inset-0 z-[70] overflow-hidden bg-[#2a1156]`}>
      <div className="absolute inset-y-0 left-0 w-3 bg-[#ff8a1e]" />
      <div className="absolute inset-y-0 right-0 w-24 bg-linear-to-l from-black/45 to-transparent" />
      <RecordLoader className="absolute left-1/2 top-1/2 w-40 -translate-x-1/2 -translate-y-1/2 sm:w-52" />
    </div>
  )
}
