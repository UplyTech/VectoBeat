import { useId } from "react"
import type { Motif, Shape } from "@/lib/community/achievements"
import { cn } from "@/lib/utils"
import type { Metal } from "./emblem/metals"
import { SHAPES } from "./emblem/shapes"

export type { Metal } from "./emblem/metals"

/** An achievement as an object: record, patch, pin or ticket. Without a metal it is only outlined, not won yet. */
export function Emblem({ shape, motif, metal, secret = false, className }: { shape: Shape; motif: Motif; metal: Metal | null; secret?: boolean; className?: string }) {
  const id = `e${useId().replace(/[^\w]/g, "")}`
  const { box, draw } = SHAPES[shape]
  return (
    <svg viewBox={box} aria-hidden className={cn("block h-auto overflow-visible", metal && "drop-shadow-[0_10px_14px_rgba(0,0,0,.45)]", className)}>
      {draw({ id, metal, motif, secret })}
    </svg>
  )
}
