/** Signs on the emblems. */
import type { ReactNode } from "react"
import { METALS, type Metal } from "./metals"

export const Place = ({ x, y, size, children, colour }: { x: number; y: number; size: number; children: ReactNode; colour: string }) => (
  <g transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`} fill="currentColor" style={{ color: colour }}>{children}</g>
)

export const Question = ({ x, y, size, colour }: { x: number; y: number; size: number; colour: string }) => (
  <text x={x} y={y + size * 0.36} textAnchor="middle" fontSize={size} fontWeight="800" fill={colour} style={{ fontFamily: "var(--font-display)" }}>?</text>
)

/** Shine of a metal, running over the edge. */
export const Metallic = ({ id, metal }: { id: string; metal: Metal }) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stopColor={METALS[metal].light} />
    <stop offset=".38" stopColor={METALS[metal].middle} />
    <stop offset=".62" stopColor={METALS[metal].dark} />
    <stop offset=".82" stopColor={METALS[metal].middle} />
    <stop offset="1" stopColor={METALS[metal].light} />
  </linearGradient>
)

export const DIM = "rgba(255,255,255,.34)"
