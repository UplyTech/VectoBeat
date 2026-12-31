import type { ReactNode } from "react"
import type { CoverId } from "@/lib/community/profile-words"

/** Always the same "random" numbers, so that server and browser draw the same picture. */
const noise = (seed: number) => {
  const value = Math.sin(seed * 12.9898) * 43758.5453
  return Math.round((value - Math.floor(value)) * 1000) / 1000
}
const row = (count: number, draw: (index: number) => ReactNode) => Array.from({ length: count }, (_, index) => draw(index))

/** Pictures 1440 by 400. `currentColor` is the colour of the person. */
const ART: Record<CoverId, ReactNode> = {
  grooves: (
    <>
      <circle cx="1090" cy="330" r="520" fill="#17131b" />
      {row(26, (index) => <circle key={index} cx="1090" cy="330" r={505 - index * 13} fill="none" stroke="currentColor" strokeWidth={index % 5 === 2 ? 3 : 1.2} opacity={0.22 + noise(index + 1) * 0.4} />)}
      <circle cx="1090" cy="330" r="150" fill="currentColor" />
      <circle cx="1090" cy="330" r="118" fill="none" stroke="#000" strokeWidth="2" opacity=".35" />
      <circle cx="1090" cy="330" r="14" fill="#0b0a0d" />
      <path d="M1090 330 770-90l190-120z" fill="#fff" opacity=".07" />
    </>
  ),
  sunset: (
    <>
      <rect width="1440" height="400" fill="#1d0b3a" />
      {row(24, (index) => <circle key={index} cx={Math.round(noise(index + 40) * 1440)} cy={Math.round(noise(index + 80) * 190)} r={1 + noise(index) * 1.6} fill="#fff" opacity=".7" />)}
      <circle cx="980" cy="270" r="190" fill="currentColor" />
      {row(6, (index) => <rect key={index} x="780" y={226 + index * 26} width="400" height={5 + index * 2.6} fill="#1d0b3a" />)}
      <path d="M0 318 170 214l120 78 150-128 190 170 120-60 160 76h530v50H0z" fill="#0d0520" />
      <rect y="348" width="1440" height="52" fill="#0d0520" />
      <path d="M0 348h1440" stroke="currentColor" strokeWidth="3" />
      {row(17, (index) => <path key={index} d={`M${720 + (index - 8) * 60} 348 ${720 + (index - 8) * 190} 400`} stroke="currentColor" strokeWidth="1.5" opacity=".5" />)}
    </>
  ),
  city: (
    <>
      <rect width="1440" height="400" fill="#120b22" />
      <circle cx="1180" cy="96" r="46" fill="currentColor" opacity=".9" />
      {row(26, (index) => {
        const height = 120 + Math.round(noise(index + 7) * 190)
        return <rect key={index} x={index * 58} y={400 - height} width="60" height={height} fill="#1e1436" />
      })}
      {row(18, (index) => {
        const height = 70 + Math.round(noise(index + 19) * 170)
        const left = index * 84 - 10
        return (
          <g key={index}>
            <rect x={left} y={400 - height} width="74" height={height} fill="#0a0613" />
            {row(Math.floor((height - 20) / 24) * 3, (place) => noise(index * 50 + place) > 0.55 && <rect key={place} x={left + 12 + (place % 3) * 19} y={400 - height + 14 + Math.floor(place / 3) * 24} width="11" height="13" fill="currentColor" opacity={0.45 + noise(place + index) * 0.5} />)}
          </g>
        )
      })}
    </>
  ),
  waves: (
    <>
      <rect width="1440" height="400" fill="#100d15" />
      {row(72, (index) => {
        const height = Math.round(24 + (0.35 + 0.65 * Math.abs(Math.sin(index / 7))) * noise(index + 3) * 330)
        return <rect key={index} x={index * 20 + 4} y={200 - height / 2} width="11" height={height} rx="5.5" fill="currentColor" opacity={index % 9 === 4 ? 0.5 : 0.95} />
      })}
    </>
  ),
  tape: (
    <>
      <rect width="1440" height="400" fill="currentColor" />
      {row(21, (index) => {
        const left = (index % 7) * 232 - 70 + (Math.floor(index / 7) % 2) * 116
        const top = Math.floor(index / 7) * 150 - 12
        return (
          <g key={index} transform={`translate(${left} ${top}) rotate(${Math.round(noise(index + 11) * 14 - 7)} 100 62)`}>
            <rect width="200" height="124" rx="10" fill="#17111d" />
            <rect x="16" y="14" width="168" height="68" rx="5" fill={index % 3 === 0 ? "#f6efe4" : index % 3 === 1 ? "#6d3bd1" : "#ff8a1e"} />
            <rect x="48" y="36" width="104" height="34" rx="17" fill="#17111d" />
            <circle cx="68" cy="53" r="11" fill="#f6efe4" /><circle cx="132" cy="53" r="11" fill="#f6efe4" />
            <path d="M44 124 56 96h88l12 28z" fill="#2c2433" />
          </g>
        )
      })}
    </>
  ),
  dots: (
    <>
      <rect width="1440" height="400" fill="#140a26" />
      {row(8 * 24, (index) => {
        const line = Math.floor(index / 24)
        const place = (index % 24) - 11.5
        const size = 26 + line * 11
        return <rect key={index} x={Math.round(720 + place * (size + 7) - size / 2)} y={Math.round(26 + line * (34 + line * 2.8))} width={size} height={Math.round(size * 0.62)} rx="4" fill={noise(index + 5) > 0.72 ? "#fff" : "currentColor"} opacity={0.12 + noise(index + 9) * 0.8} />
      })}
    </>
  ),
}

export function CoverArt({ cover, colour, className }: { cover: CoverId; colour: string; className?: string }) {
  return <svg viewBox="0 0 1440 400" preserveAspectRatio="xMidYMid slice" aria-hidden className={className} style={{ color: colour }}>{ART[cover]}</svg>
}
