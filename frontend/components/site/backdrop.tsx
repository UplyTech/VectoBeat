"use client"

import { useEffect, useRef } from "react"
import { usePathname } from "next/navigation"
import { SeasonAir } from "./season-air"
import { calm } from "@/lib/motion"

const GROOVES = [150, 178, 206, 240, 268, 300, 334, 372, 404, 440, 478, 512, 552, 588]
const BARS = Array.from({ length: 48 }, (_, i) => 26 + Math.round(70 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.6))))

/** Moving background on every page: the grooves of a turning record. Pages without forms and long texts also get a quiet level meter. */
export function Backdrop() {
  const layer = useRef<HTMLDivElement>(null)
  const bars = ["/", "/login", "/maintenance", "/stats"].includes(usePathname() ?? "")

  useEffect(() => {
    if (calm()) return
    let queued = 0
    let x = 0
    let y = 0
    const move = (event: PointerEvent) => {
      x = event.clientX / window.innerWidth - 0.5
      y = event.clientY / window.innerHeight - 0.5
      queued ||= window.requestAnimationFrame(() => {
        queued = 0
        layer.current?.style.setProperty("transform", `translate3d(${x * -28}px, ${y * -28}px, 0)`)
      })
    }
    window.addEventListener("pointermove", move, { passive: true })
    return () => {
      window.cancelAnimationFrame(queued)
      window.removeEventListener("pointermove", move)
    }
  }, [])

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div ref={layer} className="absolute inset-0 transition-transform duration-700 ease-out">
        <svg viewBox="0 0 1200 1200" className="backdrop-turn absolute -right-[520px] -top-[360px] h-[1200px] w-[1200px] opacity-[0.34] sm:-right-[420px]">
          {GROOVES.map((radius, i) => (
            <circle
              key={radius}
              cx={600}
              cy={600}
              r={radius}
              fill="none"
              stroke={i % 4 === 1 ? "#ff8a1e" : i % 4 === 3 ? "#8f5bff" : "#ffffff"}
              strokeOpacity={i % 2 ? 0.5 : 0.16}
              strokeWidth={i % 4 === 1 ? 2 : 1.2}
              strokeDasharray={i % 2 ? `${radius * 1.1} ${radius * 5.2}` : `${radius * 2.4} ${radius * 0.7}`}
              strokeLinecap="round"
              transform={`rotate(${i * 47} 600 600)`}
            />
          ))}
        </svg>
        <svg viewBox="0 0 1200 1200" className="backdrop-turn-slow absolute -left-[760px] top-[46vh] h-[1200px] w-[1200px] opacity-[0.22]">
          {GROOVES.slice(4).map((radius, i) => (
            <circle
              key={radius}
              cx={600}
              cy={600}
              r={radius}
              fill="none"
              stroke={i % 3 === 1 ? "#8f5bff" : "#ffffff"}
              strokeOpacity={i % 3 === 1 ? 0.6 : 0.16}
              strokeWidth={1.4}
              strokeDasharray={`${radius * (1 + (i % 3))} ${radius * 1.4}`}
              transform={`rotate(${i * 71} 600 600)`}
            />
          ))}
        </svg>
      </div>
      <SeasonAir />
      {bars && (
        <div className="absolute inset-x-0 bottom-0 flex h-28 items-end justify-between gap-1 px-2 opacity-[0.12] sm:gap-2">
          {BARS.map((height, i) => (
            <span
              key={i}
              className={`level-bar flex-1 rounded-t-sm ${i % 2 ? "" : "max-sm:hidden"}`}
              style={{ height: `${height}%`, background: i % 5 === 2 ? "#8f5bff" : "#ff8a1e", animationDelay: `${(i * 137) % 1600}ms` }}
            />
          ))}
        </div>
      )}
    </div>
  )
}
