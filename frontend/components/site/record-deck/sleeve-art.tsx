"use client"

/** The sleeves. */
import type { Tune } from "@/lib/sound/tunes"

export const clock = (seconds: number) => `0:${String(Math.floor(seconds)).padStart(2, "0")}`

/** Four sleeves, each drawn from what the music sounds like. */
export function SleeveArt({ tune, className }: { tune: Tune; className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden className={className}>
      {tune.id === "low-tide" && (
        <>
          <rect width="64" height="64" fill="#2a1560" />
          <circle cx="45" cy="19" r="9" fill="#ffd9a8" />
          {[34, 42, 50, 58].map((y, i) => <path key={y} d={`M-4 ${y} q9 -6 18 0 t18 0 t18 0 t18 0`} fill="none" stroke="#a874ff" strokeOpacity={0.45 + i * 0.18} strokeWidth="3" />)}
        </>
      )}
      {tune.id === "last-train" && (
        <>
          <rect width="64" height="64" fill="#231046" />
          {[14, 19, 24, 29].map((y, i) => <rect key={y} x={32 - Math.sqrt(256 - (y - 28) ** 2)} y={y - 2} width={2 * Math.sqrt(256 - (y - 28) ** 2)} height={4 - i * 0.6} fill="#ff8a1e" />)}
          <path d="M0 36 H64 M32 36 L4 64 M32 36 L60 64 M32 36 V64 M0 45 H64 M0 55 H64" stroke="#a874ff" strokeWidth="1.6" fill="none" />
        </>
      )}
      {tune.id === "rooftop" && (
        <>
          <rect width="64" height="64" fill="#ff8a1e" />
          <path d="M0 64 V38 H14 V26 H27 V44 H38 V18 H52 V34 H64 V64 Z" fill="#1a0b02" />
          {[[17, 31], [22, 31], [17, 37], [42, 24], [47, 24], [42, 31], [47, 38], [5, 44]].map(([x, y]) => <rect key={`${x}-${y}`} x={x} y={y} width="3" height="3.6" fill="#ffd9a8" />)}
        </>
      )}
      {tune.id === "loose-cable" && (
        <>
          <rect width="64" height="64" fill="#c9a7ff" />
          <path d="M-3 50 C14 62 20 38 12 28 S24 6 34 18 S30 44 44 40" fill="none" stroke="#1a0b02" strokeWidth="4.5" />
          <path d="M43 34 h8 v12 h-8 z M51 37 h8 M51 43 h8" fill="#ff6b3d" stroke="#ff6b3d" strokeWidth="3" />
        </>
      )}
    </svg>
  )
}
