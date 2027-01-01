"use client"

import { useEffect, useRef } from "react"
import { cn } from "@/lib/utils"
import { calm } from "@/lib/motion"
import { AHEAD, LOOK, NEEDS, SLEEP, src, type SkullMood } from "./skull/frames"
import { animateSkull } from "./skull/animate"

export type { SkullMood } from "./skull/frames"

/**
 * The skull from the logo. On "auto" it sleeps until somebody touches the page, then follows the
 * pointer or the last touch, and nods on the beat while the sample music plays.
 * `start` is the direction it faces first: 0 to 14, row by row from the top left, 7 is straight ahead.
 */
export function Skull({ mood = "auto", className, start = AHEAD }: { mood?: SkullMood; className?: string; start?: number }) {
  const box = useRef<HTMLDivElement>(null)
  const picture = useRef<HTMLImageElement>(null)
  const overlay = useRef<HTMLImageElement>(null)

  const awake = mood === "auto" || mood === "look" ? LOOK[start] : NEEDS[mood][0][0]
  const first = mood === "auto" ? SLEEP[0] : awake

  useEffect(() => {
    const element = box.current
    const image = picture.current
    const fade = overlay.current
    if (!element || !image || !fade || calm()) return

    return animateSkull({ element, image, fade, mood, start, first })
  }, [mood, start, first])

  return (
    <div ref={box} aria-hidden className={cn("relative aspect-square select-none", className)}>
      <picture>
        <source media="(prefers-reduced-motion: reduce)" srcSet={src(awake)} />
        { }
        <img ref={picture} src={src(first)} alt="" width={560} height={560} decoding="sync" draggable={false} className="h-full w-full object-contain" />
      </picture>
      {/* eslint-disable-next-line @next/next/no-img-element -- frames are swapped by hand */}
      <img ref={overlay} alt="" decoding="sync" draggable={false} className="pointer-events-none absolute inset-0 h-full w-full object-contain opacity-0" />
    </div>
  )
}
