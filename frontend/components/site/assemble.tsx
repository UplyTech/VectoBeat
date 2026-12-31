import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

/** Cuts in per cent: left, top, right, bottom. And where the piece floats before everything fits together. */
const PIECES: Array<{ cut: [number, number, number, number]; from: [string, string, string, string] }> = [
  { cut: [0, 0, 78, 0], from: ["-26%", "6%", "160px", "-13deg"] },
  { cut: [22, 0, 34, 58], from: ["-4%", "-46%", "90px", "7deg"] },
  { cut: [66, 0, 0, 58], from: ["32%", "-34%", "220px", "15deg"] },
  { cut: [22, 42, 42, 0], from: ["-6%", "44%", "260px", "-6deg"] },
  { cut: [58, 42, 0, 0], from: ["28%", "36%", "120px", "11deg"] },
]

/** A picture in five pieces. While you scroll they fly together, and apart again when it leaves the screen. */
export function Assemble({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("assemble relative", className)}>
      {PIECES.map(({ cut: [left, top, right, bottom], from: [x, y, z, turn] }, i) => (
        <div
          key={i}
          aria-hidden={i > 0 || undefined}
          className={cn("piece", i > 0 && "absolute inset-0")}
          style={{ clipPath: `inset(${top}% ${right}% ${bottom}% ${left}%)`, "--px": x, "--py": y, "--pz": z, "--pr": turn } as React.CSSProperties}
        >
          {children}
        </div>
      ))}
    </div>
  )
}
