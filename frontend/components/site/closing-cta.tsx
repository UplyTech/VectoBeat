"use client"

import type { ReactNode } from "react"
import { Prop3D, type PropName } from "./prop-3d"
import { SmartLink } from "./smart-link"
import { LINKS, type SiteLink } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

/** Last band of a page. Every page brings its own sentence: what the reader has just learnt decides what fits. */
export function ClosingCta({ title, body, object = "record", second = LINKS.guide, ground = "violet", flush }: { title: ReactNode; body?: ReactNode; object?: PropName; second?: SiteLink; ground?: "violet" | "orange"; flush?: boolean }) {
  const text = useText()
  const orange = ground === "orange"
  return (
    <section className={cn("band relative overflow-hidden", !flush && "mt-28", orange ? "bg-[#ff8a1e] text-[#1a0b02]" : "bg-[#2c1258] text-white")}>
      <div className="wrap grid items-end gap-x-10 md:grid-cols-[minmax(0,1fr)_380px]">
        <div className="py-16 md:py-24">
          <h2 className="max-w-[15ch] text-4xl font-extrabold sm:text-6xl">{title}</h2>
          <p className={cn("mt-5 max-w-[48ch] text-lg sm:text-xl", orange ? "text-[#3a1c05]" : "text-[#e4d8ff]")}>
            {body ?? text({ en: "Free, without an account and without a card.", de: "Kostenlos, ohne Konto und ohne Karte." })}
          </p>
          <div className={cn("mt-8 flex flex-wrap gap-3", orange && "on-orange")}>
            <SmartLink link={LINKS.invite} className="btn btn-lg btn-flow" />
            <SmartLink link={second} className="btn btn-lg btn-line" />
          </div>
        </div>
        <Prop3D name={object} className="-mb-14 -mt-10 w-64 justify-self-end md:-mb-20 md:mt-0 md:w-full" />
      </div>
    </section>
  )
}
