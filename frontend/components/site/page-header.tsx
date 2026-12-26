import type { ReactNode } from "react"
import { Prop3D, type PropName } from "./prop-3d"

/** The same head on every page: title, one sentence, what to do next, and an object that fits the page. */
export function PageHeader({
  title,
  intro,
  object,
  actions,
  children,
}: {
  title: ReactNode
  intro?: ReactNode
  object?: PropName
  actions?: ReactNode
  children?: ReactNode
}) {
  return (
    <header className="wrap grid items-center gap-x-10 gap-y-2 pb-14 pt-28 md:pb-20 md:pt-36 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="order-2 lg:order-1">
        <h1 className="max-w-[16ch] text-[2.6rem] font-extrabold sm:text-6xl lg:text-7xl">{title}</h1>
        {intro && <p className="mt-5 max-w-[58ch] text-lg leading-relaxed text-foreground/75 sm:text-xl">{intro}</p>}
        {actions && <div className="mt-8 flex flex-wrap gap-3">{actions}</div>}
        {children}
      </div>
      {object && <Prop3D name={object} className="order-1 w-40 sm:w-52 lg:order-2 lg:w-full" />}
    </header>
  )
}
