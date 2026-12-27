import { useId, type ReactNode } from "react"
import type { Motif, Shape } from "@/lib/community/achievements"
import { cn } from "@/lib/utils"
import { drawMotif } from "./motifs"

export type Metal = "bronze" | "silver" | "gold" | "platinum"

const METALS: Record<Metal, { light: string; middle: string; dark: string; ink: string }> = {
  bronze: { light: "#f3bd8d", middle: "#b56b34", dark: "#6b3412", ink: "#2b1205" },
  silver: { light: "#f7f9fb", middle: "#a4adb9", dark: "#545c68", ink: "#1b1f25" },
  gold: { light: "#ffeeb0", middle: "#e3a51f", dark: "#8b5806", ink: "#2c1a02" },
  platinum: { light: "#ffffff", middle: "#c3d0ea", dark: "#6a63b0", ink: "#22124f" },
}
/** Ground colours, so that two of a kind do not look the same. */
const ENAMEL = ["#ff8a1e", "#7a45e0", "#d63b52", "#1f8f86", "#e0569b", "#3e6fe0", "#c98a12", "#6aa53a", "#b04be0"]
const FABRIC = ["#e8740c", "#5a2cb8", "#a82440", "#1d6d73", "#2e4fa8", "#8a5a12"]
const colourOf = (list: string[], motif: Motif) => list[[...motif].reduce((sum, letter) => sum * 7 + letter.charCodeAt(0), 3) % list.length]

type Parts = { id: string; metal: Metal | null; motif: Motif; secret: boolean }
const Place = ({ x, y, size, children, colour }: { x: number; y: number; size: number; children: ReactNode; colour: string }) => (
  <g transform={`translate(${x - size / 2} ${y - size / 2}) scale(${size / 24})`} fill="currentColor" style={{ color: colour }}>{children}</g>
)
const Question = ({ x, y, size, colour }: { x: number; y: number; size: number; colour: string }) => (
  <text x={x} y={y + size * 0.36} textAnchor="middle" fontSize={size} fontWeight="800" fill={colour} style={{ fontFamily: "var(--font-display)" }}>?</text>
)

/** Shine of a metal, running over the edge. */
const Metallic = ({ id, metal }: { id: string; metal: Metal }) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stopColor={METALS[metal].light} />
    <stop offset=".38" stopColor={METALS[metal].middle} />
    <stop offset=".62" stopColor={METALS[metal].dark} />
    <stop offset=".82" stopColor={METALS[metal].middle} />
    <stop offset="1" stopColor={METALS[metal].light} />
  </linearGradient>
)

const DIM = "rgba(255,255,255,.34)"

function RecordShape({ id, metal, motif, secret }: Parts) {
  const colours = metal && METALS[metal]
  return (
    <>
      <defs>
        {metal && <Metallic id={`${id}m`} metal={metal} />}
        <radialGradient id={`${id}l`} cx=".35" cy=".3"><stop offset="0" stopColor="#ffb25e" /><stop offset=".55" stopColor="#f07a10" /><stop offset="1" stopColor="#6d3bd1" /></radialGradient>
      </defs>
      <circle cx="60" cy="60" r="56" fill={metal ? `url(#${id}m)` : "none"} stroke={metal ? "rgba(0,0,0,.35)" : DIM} strokeDasharray={metal ? undefined : "3 5"} />
      {[51, 47, 43, 39, 35, 31].map((radius, index) => (
        <circle key={radius} cx="60" cy="60" r={radius} fill="none" stroke={metal ? "rgba(0,0,0,.28)" : DIM} strokeWidth={index % 3 === 1 ? 1.4 : 0.7} opacity={metal ? 1 : 0.5} />
      ))}
      {metal && <><path d="M60 60 19 22a56 56 0 0 1 22-14z" fill="#fff" opacity=".42" /><path d="M60 60 101 98a56 56 0 0 1-22 14z" fill="#fff" opacity=".28" /></>}
      <circle cx="60" cy="60" r="26" fill={metal ? `url(#${id}l)` : "none"} stroke={colours ? colours.ink : DIM} strokeWidth="1.5" />
      {metal ? <Place x={60} y={60} size={29} colour="#1a0b02">{drawMotif(motif, "#f58a26")}</Place> : secret ? <Question x={60} y={60} size={28} colour={DIM} /> : <Place x={60} y={60} size={27} colour={DIM}>{drawMotif(motif, "#0b0a0d")}</Place>}
    </>
  )
}

const PATCH = "M60 5c13 7 29 10 46 9 5 34-2 74-46 101C16 88 9 48 14 14c17 1 33-2 46-9z"
const PATCH_INNER = "M60 13.5c11 5.5 24 8.4 38.5 8.200C101.5 50 95 82 60 105 25 82 18.5 50 21.5 21.7 36 21.9 49 19 60 13.500z"
function PatchShape({ id, metal, motif, secret }: Parts) {
  const cloth = colourOf(FABRIC, motif)
  const thread = metal ? METALS[metal] : null
  return (
    <>
      <defs>
        <pattern id={`${id}w`} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">
          <path d="M0 1h4M0 3h4" stroke="rgba(0,0,0,.2)" strokeWidth=".9" />
          <path d="M0 2h4" stroke="rgba(255,255,255,.1)" strokeWidth=".7" />
        </pattern>
      </defs>
      {thread ? (
        <>
          <path d={PATCH} fill={thread.dark} />
          {/* The thick seam around a patch: many short stitches across the edge. */}
          <path d={PATCH} fill="none" stroke={thread.middle} strokeWidth="9" strokeDasharray="2.3 .7" />
          <path d={PATCH} fill="none" stroke={thread.light} strokeWidth="3" strokeDasharray="1.4 1.6" opacity=".75" />
          <path d={PATCH_INNER} fill={cloth} />
          <path d={PATCH_INNER} fill={`url(#${id}w)`} />
          <path d={PATCH_INNER} fill="none" stroke="#fff3df" strokeWidth="1.3" strokeDasharray="4 2.6" opacity=".75" transform="translate(60 60) scale(.9) translate(-60 -60)" />
          <g transform="translate(1.2 1.6)" opacity=".4"><Place x={60} y={55} size={50} colour="#000">{drawMotif(motif, "transparent")}</Place></g>
          <Place x={60} y={55} size={50} colour="#fff3df">{drawMotif(motif, cloth)}</Place>
          <path d={PATCH_INNER} fill={`url(#${id}w)`} opacity=".55" />
        </>
      ) : (
        <>
          <path d={PATCH} fill="none" stroke={DIM} strokeWidth="1.5" strokeDasharray="3 5" />
          {secret ? <Question x={60} y={55} size={46} colour={DIM} /> : <Place x={60} y={55} size={46} colour={DIM}>{drawMotif(motif, "#1d0c3d")}</Place>}
        </>
      )}
    </>
  )
}

const SKULL = "M56 15c-24 0-40 15.5-40 36.5 0 11 4.5 19.5 12 25.5 1.8 1.5 2.5 3.2 2.5 5.500v8c0 4.6 3.2 7.5 7.5 7.500h36c4.3 0 7.5-2.9 7.5-7.500v-8c0-2.3.7-4 2.5-5.5 7.5-6 12-14.5 12-25.500C96 30.5 80 15 56 15z"
function PinShape({ id, metal, motif, secret }: Parts) {
  const enamel = colourOf(ENAMEL, motif)
  if (!metal) {
    return (
      <>
        <path d={SKULL} fill="none" stroke={DIM} strokeWidth="1.5" strokeDasharray="3 5" />
        <circle cx="86" cy="86" r="25" fill="#131017" stroke={DIM} strokeWidth="1.5" strokeDasharray="3 5" />
        {secret ? <Question x={86} y={86} size={30} colour={DIM} /> : <Place x={86} y={86} size={27} colour={DIM}>{drawMotif(motif, "#131017")}</Place>}
      </>
    )
  }
  const edge = `url(#${id}m)`
  return (
    <>
      <defs><Metallic id={`${id}m`} metal={metal} /></defs>
      {/* headphones */}
      <path d="M13 58C9 26 28 6 56 6s47 20 43 52" fill="none" stroke={edge} strokeWidth="8" strokeLinecap="round" />
      <path d={SKULL} fill="#f6efe4" stroke={edge} strokeWidth="5" strokeLinejoin="round" />
      <path d="M22 47c1-15 12-26 28-27" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".9" />
      <rect x="4" y="44" width="17" height="30" rx="8" fill={enamel} stroke={edge} strokeWidth="4" />
      <rect x="91" y="44" width="17" height="30" rx="8" fill={enamel} stroke={edge} strokeWidth="4" />
      <g fill="#17111d"><ellipse cx="41" cy="53" rx="10" ry="11.5" /><ellipse cx="71" cy="53" rx="10" ry="11.5" /><path d="m56 65 5 10H51z" /></g>
      <path d="M46 84v11M56 84v11M66 84v11" stroke="#17111d" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="37.5" cy="49" r="3" fill="#fff" opacity=".9" /><circle cx="67.5" cy="49" r="3" fill="#fff" opacity=".9" />
      <circle cx="88" cy="88" r="27" fill={enamel} stroke={edge} strokeWidth="5" />
      <path d="M69 82a21 21 0 0 1 14-14" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" opacity=".55" />
      <Place x={88} y={88} size={31} colour="#fff8ec">{drawMotif(motif, enamel)}</Place>
    </>
  )
}

const TICKET = "M8 4h146a6 6 0 0 1 6 6v66a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V10a6 6 0 0 1 6-6z"
/** Rounded, so that server and browser write the same numbers. */
const RAYS = Array.from({ length: 14 }, (_, index) => {
  const point = (turn: number) => `${(58 + 140 * Math.cos((turn / 14) * 2 * Math.PI)).toFixed(1)} ${(43 + 140 * Math.sin((turn / 14) * 2 * Math.PI)).toFixed(1)}`
  return `M58 43 ${point(index)} ${point(index + 0.5)}z`
})
function TicketShape({ id, metal, motif, secret }: Parts) {
  if (!metal) {
    return (
      <>
        <rect x="3" y="5" width="156" height="76" rx="6" fill="none" stroke={DIM} strokeWidth="1.5" strokeDasharray="3 5" />
        <path d="M112 5v76" stroke={DIM} strokeWidth="1.5" strokeDasharray="3 5" />
        {secret ? <Question x={58} y={43} size={44} colour={DIM} /> : <Place x={58} y={43} size={42} colour={DIM}>{drawMotif(motif, "#ff8a1e")}</Place>}
      </>
    )
  }
  return (
    <>
      <defs>
        <linearGradient id={`${id}t`} x1="0" y1="0" x2="1" y2=".7"><stop offset="0" stopColor="#ff9a3c" /><stop offset=".5" stopColor="#f4631e" /><stop offset="1" stopColor="#7a35d6" /></linearGradient>
        <Metallic id={`${id}m`} metal={metal} />
        <clipPath id={`${id}c`}><path d={TICKET} /></clipPath>
        {/* Two half circles are punched out where the stub is torn off. */}
        <mask id={`${id}h`}><rect width="162" height="86" fill="#fff" /><circle cx="112" cy="4" r="6" fill="#000" /><circle cx="112" cy="82" r="6" fill="#000" /></mask>
      </defs>
      <g mask={`url(#${id}h)`}>
        <g clipPath={`url(#${id}c)`}>
          <rect width="162" height="86" fill={`url(#${id}t)`} />
          {RAYS.map((ray) => <path key={ray} d={ray} fill="#fff" opacity=".1" />)}
          <rect x="112" width="50" height="86" fill="#1a0b02" opacity=".22" />
        </g>
        <rect x="8" y="10" width="98" height="66" rx="3" fill="none" stroke={`url(#${id}m)`} strokeWidth="2.5" />
        <path d="M112 12v64" stroke="#1a0b02" strokeWidth="1.6" strokeDasharray="1 4" strokeLinecap="round" />
        <circle cx="58" cy="43" r="25" fill="#1a0b02" />
        <circle cx="58" cy="43" r="25" fill="none" stroke={`url(#${id}m)`} strokeWidth="3" />
        <Place x={58} y={43} size={32} colour="#ffd9a8">{drawMotif(motif, "#1a0b02")}</Place>
        <g fill="#ffe6c8"><path d="m22 38 1.8 3.9 4.2.4-3.1 2.9.9 4.2-3.8-2.2-3.8 2.2.9-4.2-3.1-2.9 4.2-.4zM94 38l1.8 3.9 4.2.4-3.1 2.9.9 4.2-3.8-2.2-3.8 2.2.9-4.2-3.1-2.9 4.2-.4z" /></g>
        <g fill="#ffe6c8">{[2, 1, 3, 1, 2, 1, 1, 3, 2].reduce<{ y: number; bars: ReactNode[] }>(({ y, bars }, height, index) => ({ y: y + height * 2.4 + 2, bars: [...bars, <rect key={index} x="124" y={y} width="24" height={height * 2.4} />] }), { y: 15, bars: [] }).bars}</g>
      </g>
    </>
  )
}

const SHAPES: Record<Shape, { box: string; draw: (parts: Parts) => ReactNode }> = {
  record: { box: "0 0 120 120", draw: RecordShape },
  patch: { box: "0 0 120 120", draw: PatchShape },
  pin: { box: "0 0 118 118", draw: PinShape },
  ticket: { box: "0 0 162 86", draw: TicketShape },
}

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
