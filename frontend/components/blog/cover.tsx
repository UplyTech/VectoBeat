import type { ReactNode } from "react"
import { cn } from "@/lib/utils"

const INKS = [
  ["#ff8a1e", "#2a1156", "#f8e6c6"], ["#2a1156", "#ff8a1e", "#a874ff"], ["#f8e6c6", "#c23a12", "#2a1156"], ["#14705a", "#f8e6c6", "#ff8a1e"],
  ["#c23a12", "#f8e6c6", "#2a1156"], ["#8f5be0", "#170a2e", "#ffb04a"], ["#170a2e", "#8f5be0", "#ff8a1e"], ["#5a1240", "#ffb04a", "#f8e6c6"],
] as const

/** The same number for the same words, on the server and in the browser. */
const numberOf = (words: string) => {
  let sum = 2166136261
  for (const char of words) sum = Math.imul(sum ^ char.codePointAt(0)!, 16777619)
  return sum >>> 0
}
const times = (count: number, draw: (_index: number) => ReactNode) => Array.from({ length: count }, (_, index) => draw(index))

/** Eight ways to fill a sleeve of 200 by 200, each with a seed `n`. */
const MOTIFS: Array<(_n: number, _a: string, _b: string) => ReactNode> = [
  (n, a, b) => times(9, (i) => <circle key={i} cx={60 + (n % 90)} cy={150} r={170 - i * 19} fill={i % 2 ? b : a} />),
  (n, a, b) => times(11, (i) => <rect key={i} x={i * 19 - 4} y={100 - (30 + ((n >> i) % 7) * 11)} width="12" height={2 * (30 + ((n >> i) % 7) * 11)} rx="6" fill={i % 4 === n % 4 ? b : a} />),
  (n, a, b) => <><circle cx="100" cy="92" r="58" fill={a} />{times(6, (i) => <rect key={i} x="30" y={84 + i * 12} width="140" height={2.5 + i * 1.5} fill="var(--ground)" />)}<path d={`M0 200V${150 + (n % 18)}L60 118 108 160 150 128 200 166V200z`} fill={b} /></>,
  (n, a, b) => times(16, (i) => <path key={i} d="M0 0h50v50z" transform={`translate(${(i % 4) * 50} ${Math.floor(i / 4) * 50}) rotate(${((n >> i) % 4) * 90} 25 25)`} fill={(n >> (i + 3)) % 3 ? a : b} />),
  (n, a, b) => times(7, (i) => <path key={i} d={`M-10 ${30 + i * 26} q 28 ${-30 + (n % 12)} 56 0 t 56 0 t 56 0 t 56 0`} fill="none" stroke={i % 3 === 1 ? b : a} strokeWidth="11" strokeLinecap="round" />),
  (n, a, b) => <><g transform={`rotate(${n % 40} 100 100)`}>{times(18, (i) => <path key={i} d="M100 100 L92 -40 H108z" transform={`rotate(${i * 20} 100 100)`} fill={a} />)}</g><circle cx="100" cy="100" r="38" fill={b} /><circle cx="100" cy="100" r="7" fill="var(--ground)" /></>,
  (n, a, b) => times(25, (i) => <circle key={i} cx={20 + (i % 5) * 40} cy={20 + Math.floor(i / 5) * 40} r={6 + ((n >> (i % 15)) % 5) * 3} fill={(n >> (i % 11)) % 4 === 0 ? b : a} />),
  (n, a, b) => <><path d={`M0 ${40 + (n % 40)} L200 ${120 + (n % 30)} V200 H0z`} fill={a} /><rect x="44" y="52" width="112" height="72" rx="9" fill={b} /><rect x="60" y="66" width="80" height="26" rx="5" fill="var(--ground)" />{[78, 122].map((x) => <circle key={x} cx={x} cy="79" r="8" fill={a} />)}</>,
]

/** A drawn record sleeve. Every article has its own, made from its address. */
export function Cover({ seed, className }: { seed: string; className?: string }) {
  const n = numberOf(seed)
  const [ground, a, b] = INKS[n % INKS.length]
  return (
    <svg viewBox="0 0 200 200" aria-hidden className={cn("block", className)} style={{ background: ground, "--ground": ground } as React.CSSProperties}>
      {MOTIFS[(n >>> 5) % MOTIFS.length](n >>> 9, a, b)}
      <rect width="200" height="200" fill="none" stroke="#000" strokeOpacity=".22" />
    </svg>
  )
}
