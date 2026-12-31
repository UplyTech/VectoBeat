import Image from "next/image"
import { cn } from "@/lib/utils"

/** The record player from the product film: the disc turns, the arm rests on it. */
export function Turntable({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("relative aspect-square", className)}>
      <Image src="/3d/turntable-body.webp" alt="" fill sizes="600px" className="object-contain" priority />
      <Image src="/3d/turntable-arm.webp" alt="" fill sizes="600px" className="object-contain" priority />
    </div>
  )
}
