"use client"

import { useEffect, useRef } from "react"

const clamp = (value: number) => Math.min(1, Math.max(0, value))

/** The page starts black, turns violet on the way down and is orange where it ends. */
export function ScrollColour() {
  const violet = useRef<HTMLDivElement>(null)
  const orange = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let queued = 0
    const update = () => {
      queued = 0
      const y = window.scrollY
      const view = window.innerHeight
      const finale = document.getElementById("finale")
      const end = finale ? finale.getBoundingClientRect().top + y : document.documentElement.scrollHeight
      const rise = clamp((y - view * 0.5) / (view * 1.6))
      const fire = clamp((y + view * 0.55 - end) / (view * 0.4))
      if (violet.current) violet.current.style.opacity = String(rise * (1 - fire))
      if (orange.current) orange.current.style.opacity = String(fire)
    }
    const request = () => {
      queued ||= window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener("scroll", request, { passive: true })
    window.addEventListener("resize", request)
    return () => {
      window.cancelAnimationFrame(queued)
      window.removeEventListener("scroll", request)
      window.removeEventListener("resize", request)
    }
  }, [])

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
      <div ref={violet} className="absolute inset-0 bg-[#1f0d3d] opacity-0" />
      <div ref={orange} className="absolute inset-0 bg-[#ff8a1e] opacity-0" />
    </div>
  )
}
