import type { ReactNode } from "react"
import { Prop3D, type PropName } from "./prop-3d"
import { cn } from "@/lib/utils"

const GROUNDS = {
  violet: "bg-[#2a1156] text-white [--soft:#e4d8ff]",
  orange: "bg-[#ff8a1e] text-[#1a0b02] [--soft:#3a1c05]",
} as const

/**
 * Head of a page. Three forms, so that pages with different jobs look different:
 * with `ground` a coloured band with a large object that hangs over its edge, without one
 * a quiet head, and with `form="article"` just title and text for pages that are read.
 */
export function PageHeader({
  title,
  intro,
  object,
  actions,
  ground,
  form = "page",
  children,
}: {
  title: ReactNode
  intro?: ReactNode
  object?: PropName
  actions?: ReactNode
  ground?: keyof typeof GROUNDS
  form?: "page" | "article"
  children?: ReactNode
}) {
  const words = (
    <>
      <h1 className={cn("font-extrabold", form === "article" ? "max-w-[20ch] text-4xl sm:text-6xl" : "max-w-[16ch] text-[2.6rem] sm:text-6xl lg:text-7xl")}>{title}</h1>
      {intro && <p className={cn("mt-5 max-w-[58ch] text-lg leading-relaxed sm:text-xl", ground ? "text-[var(--soft)]" : "text-foreground/75")}>{intro}</p>}
      {actions && <div className={cn("mt-8 flex flex-wrap gap-3", ground === "orange" && "on-orange")}>{actions}</div>}
      {children}
    </>
  )
  if (form === "article") return <header className="wrap pb-12 pt-28 md:pb-14 md:pt-36">{words}</header>
  if (ground) {
    return (
      <header className={cn("relative mb-16 pt-16 md:mb-24", GROUNDS[ground])}>
        <div className="wrap grid items-end gap-x-10 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div className="pb-12 pt-12 md:pb-20 md:pt-20">{words}</div>
          {object && <Prop3D name={object} className="-mb-10 -mt-6 w-56 justify-self-end drop-shadow-[0_30px_40px_rgba(0,0,0,.45)] sm:w-72 lg:-mb-16 lg:mt-0 lg:w-full" />}
        </div>
      </header>
    )
  }
  return (
    <header className="wrap grid items-center gap-x-10 gap-y-2 pb-14 pt-28 md:pb-20 md:pt-36 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="order-2 lg:order-1">{words}</div>
      {object && <Prop3D name={object} className="order-1 w-40 sm:w-52 lg:order-2 lg:w-full" />}
    </header>
  )
}
