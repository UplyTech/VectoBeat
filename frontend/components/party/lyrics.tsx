"use client"

/** The words of the song. */
import { useLayoutEffect, useRef } from "react"
import type { Line } from "./use-party"
import { cn } from "@/lib/utils"

/** Reading starts a little before singing. */
const AHEAD = 400

export function Lyrics({ lines, position }: { lines: Line[]; position: number }) {
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const line = lines.findLastIndex((entry) => entry.at <= position + AHEAD)
  useLayoutEffect(() => {
    const place = () => {
      const element = list.current?.children[Math.max(0, line)] as HTMLElement | undefined
      if (!box.current || !list.current || !element) return
      list.current.style.transform = `translateY(${box.current.clientHeight * 0.36 - element.offsetTop - element.clientHeight / 2}px)`
    }
    place()
    window.addEventListener("resize", place)
    return () => window.removeEventListener("resize", place)
  }, [line, lines])
  return (
    <div ref={box} className="min-h-0 flex-1 overflow-hidden [mask-image:linear-gradient(transparent,#000_16%,#000_80%,transparent)]">
      <ol ref={list} className="relative transition-transform duration-700 ease-out">
        {lines.map((entry, i) => (
          <li key={`${entry.at}-${i}`} aria-current={i === line ? "true" : undefined} className={cn("origin-left text-balance py-[1.1vmin] text-[clamp(1.35rem,4.4vmin+0.4vw,4.6rem)] font-bold leading-tight transition-opacity duration-500", i === line ? "opacity-100" : i < line ? "opacity-35" : "opacity-60")}>
            {entry.text}
          </li>
        ))}
      </ol>
    </div>
  )
}
