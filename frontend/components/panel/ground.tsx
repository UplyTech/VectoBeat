"use client"

import { useEffect, useState } from "react"
import { cn } from "@/lib/utils"

/** Dark enough that white text can be read on it, whatever the colour of the cover is. */
const tone = (colour: string, share: number) => `color-mix(in srgb, ${colour} ${share}%, #100a17)`

/** The ground behind a song in one colour. A new colour fades in over the old one. */
export function Ground({ colour, share = 30, className }: { colour: string; share?: number; className?: string }) {
  const [layers, setLayers] = useState([{ id: 0, colour }])
  const last = layers[layers.length - 1]
  if (last.colour !== colour) setLayers([last, { id: last.id + 1, colour }])
  useEffect(() => {
    if (layers.length < 2) return
    const timer = window.setTimeout(() => setLayers((old) => old.slice(-1)), 1900)
    return () => window.clearTimeout(timer)
  }, [layers])
  return (
    <span aria-hidden className={cn("absolute inset-0 overflow-hidden", className)}>
      {layers.map((layer, i) => (
        <span key={layer.id} className={cn("absolute inset-0", i > 0 && "ground-in")} style={{ background: tone(layer.colour, share) }} />
      ))}
    </span>
  )
}
