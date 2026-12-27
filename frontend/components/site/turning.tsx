import { cn } from "@/lib/utils"

/** A big record that keeps turning. The light stays where it is, only the grooves and the label move. */
export function Turning({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn("aspect-square", className)}>
      <svg viewBox="0 0 600 600" className="size-full">
        <defs>
          <radialGradient id="vinyl" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#241a30" />
            <stop offset="0.6" stopColor="#120c1a" />
            <stop offset="1" stopColor="#07050a" />
          </radialGradient>
          <linearGradient id="shine" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0.28" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.4" stopColor="#d9c2ff" stopOpacity="0.2" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.6" stopColor="#ffb878" stopOpacity="0.16" />
            <stop offset="0.72" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <circle cx="300" cy="300" r="296" fill="url(#vinyl)" />
        <g className="record-turn">
          {Array.from({ length: 22 }, (_, i) => (
            <circle key={i} cx="300" cy="300" r={118 + i * 8} fill="none" stroke="#fff" strokeOpacity={i % 5 === 0 ? 0.13 : 0.05} strokeWidth="1.2" strokeDasharray={`${240 + ((i * 97) % 300)} ${20 + ((i * 53) % 90)}`} />
          ))}
          <circle cx="300" cy="300" r="100" fill="#6d3bd1" />
          <circle cx="300" cy="300" r="100" fill="none" stroke="#ff8a1e" strokeWidth="7" />
          <image href="/logo-small.webp" x="222" y="222" width="156" height="156" />
        </g>
        <circle cx="300" cy="300" r="296" fill="url(#shine)" />
        <circle cx="300" cy="300" r="5" fill="#07050a" />
      </svg>
    </div>
  )
}
