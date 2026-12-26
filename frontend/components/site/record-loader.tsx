import { cn } from "@/lib/utils"

/** The one loading sign of VectoBeat: a record that starts turning. */
export function RecordLoader({ label, className }: { label?: string; className?: string }) {
  return (
    <div role={label ? "status" : undefined} aria-hidden={label ? undefined : true} className={cn("w-20", className)}>
      <svg viewBox="0 0 100 100" className="record-start w-full">
        <circle cx="50" cy="50" r="49" fill="#0b0810" />
        {[44, 39, 34, 29].map((r, i) => (
          <circle key={r} cx="50" cy="50" r={r} fill="none" stroke="#fff" strokeOpacity=".2" strokeWidth=".7" strokeDasharray={`${r * (1.6 + i * 0.4)} ${r * 0.8}`} />
        ))}
        <path d="M50 50 L78 12 A47 47 0 0 1 92 30 Z" fill="#c9a7ff" fillOpacity=".16" />
        <path d="M50 50 L22 88 A47 47 0 0 1 8 70 Z" fill="#ffb878" fillOpacity=".14" />
        <circle cx="50" cy="50" r="17" fill="#ff8a1e" />
        <circle cx="50" cy="41" r="2.6" fill="#2a1156" />
        <circle cx="50" cy="50" r="2" fill="#0b0810" />
      </svg>
      {label && <span className="sr-only">{label}</span>}
    </div>
  )
}
