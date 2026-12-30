import Link from "next/link"
import type { ReactNode } from "react"
import { Scene } from "@/components/blog/scene"
import type { SceneId } from "@/components/blog/scenes"
import { cn } from "@/lib/utils"

const TONES = {
  violet: "bg-[#251049] text-white",
  plum: "bg-[#34112f] text-white",
  teal: "bg-[#0e3a33] text-white",
  red: "bg-[#4a1a14] text-white",
  orange: "on-orange bg-[#ff8a1e] text-[#1a0b02] [--foreground:#1a0b02] [--border:#1a0b0244] [--primary:#1a0b02]",
  paper: "on-paper on-orange",
} as const
export type Tone = keyof typeof TONES

/** A strip of colour across the whole page. */
export function Band({ tone, id, className, children }: { tone: Tone; id?: string; className?: string; children: ReactNode }) {
  return (
    <section id={id} className={cn("relative scroll-mt-16 py-16 md:py-24", TONES[tone], className)}>
      <div className="wrap">{children}</div>
    </section>
  )
}

/** A picture stuck to the page with tape: one of the 3D scenes, or whatever is put inside. */
export function Photo({ scene, tilt = 0.6, caption, className, children }: { scene?: SceneId; tilt?: number; caption?: ReactNode; className?: string; children?: ReactNode }) {
  return (
    <figure className={cn("taped relative border-[10px] border-b-0 border-[#fffaf0] bg-[#fffaf0] text-[#1a0b02] shadow-[0_22px_50px_rgba(8,2,20,.42)] sm:border-[13px] sm:border-b-0", className)} style={{ transform: `rotate(${tilt / 2}deg)` }}>
      {scene ? <Scene id={scene} sizes="(min-width: 1024px) 620px, 100vw" className="aspect-video w-full" /> : children}
      <figcaption className={cn("text-base leading-snug", caption ? "px-1 py-3" : "h-3")}>{caption}</figcaption>
    </figure>
  )
}

/** Short points, each on its own sheet of paper. */
export function Slips({ items, className, numbered, wide }: { items: ReadonlyArray<readonly ReactNode[]>; className?: string; numbered?: boolean; wide?: boolean }) {
  const List = numbered ? "ol" : "ul"
  return (
    <List className={cn("grid gap-5 sm:grid-cols-2 sm:gap-6", !wide && items.length % 3 === 0 && "lg:grid-cols-3", className)}>
      {items.map(([title, body], i) => (
        <li key={i} className="bg-[#f6ead2] p-6 text-[#1a0b02] sm:p-8">
          {numbered && <span aria-hidden className="font-display float-right -mt-2 ml-3 text-6xl font-extrabold leading-none opacity-30">{i + 1}</span>}
          <h3 className="font-display text-2xl font-extrabold leading-tight sm:text-[1.7rem]">{title}</h3>
          <div className="mt-2.5 text-lg leading-snug">{body}</div>
        </li>
      ))}
    </List>
  )
}

/** A picture you can click, with its words below. */
export function SceneTile({ href, scene, title, body, note, big, className }: { href: string; scene: SceneId; title: ReactNode; body?: ReactNode; note?: ReactNode; big?: boolean; className?: string }) {
  return (
    <Link href={href} className={cn("group flex flex-col overflow-hidden bg-card text-foreground", className)}>
      <span className={cn("block overflow-hidden", big && "min-h-0 flex-1")}>
        <Scene id={scene} sizes={big ? "(min-width: 1024px) 760px, 100vw" : "(min-width: 1024px) 380px, (min-width: 640px) 50vw, 100vw"} className={cn("w-full transition-transform duration-500 group-hover:scale-[1.04]", big ? "h-full min-h-full object-[50%_35%] max-lg:aspect-video" : "aspect-video")} />
      </span>
      <span className={cn("flex flex-col p-5 sm:p-6", big ? "sm:p-8" : "flex-1")}>
        <span className={cn("font-display font-extrabold leading-[1.08] decoration-2 underline-offset-4 group-hover:underline", big ? "text-3xl sm:text-5xl" : "text-2xl")}>{title}</span>
        {body && <span className={cn("mt-2 block leading-snug", big ? "text-xl" : "text-lg")}>{body}</span>}
        {note && <span className="mt-auto block pt-4 font-semibold">{note}</span>}
      </span>
    </Link>
  )
}

/** Heading of a section with an optional line below. */
export function Head({ title, body, className }: { title: ReactNode; body?: ReactNode; className?: string }) {
  return (
    <div className={cn("max-w-[46rem]", className)}>
      <h2 className="text-4xl font-extrabold sm:text-6xl">{title}</h2>
      {body && <p className="mt-4 max-w-[58ch] text-lg leading-relaxed opacity-90 sm:text-xl">{body}</p>}
    </div>
  )
}
