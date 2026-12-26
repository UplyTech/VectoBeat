"use client"

import type { ReactNode } from "react"
import { Prop3D, type PropName } from "./prop-3d"
import { SmartLink } from "./smart-link"
import { LINKS, type SiteLink } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"

/** Last block of the marketing pages. */
export function ClosingCta({ title, body, object = "record", second = LINKS.guide }: { title?: ReactNode; body?: ReactNode; object?: PropName; second?: SiteLink }) {
  const text = useText()
  return (
    <section className="wrap pt-24">
      <div className="grid items-center gap-8 overflow-hidden rounded-2xl border border-border bg-card px-6 pt-10 sm:px-12 md:grid-cols-[minmax(0,1fr)_300px] md:py-12">
        <div>
          <h2 className="max-w-[18ch] text-4xl font-extrabold sm:text-5xl">{title ?? text({ en: "Your voice channel is still quiet.", de: "Dein Sprachkanal ist noch still." })}</h2>
          <p className="mt-4 max-w-[52ch] text-lg text-foreground/70">
            {body ?? text({ en: "Invite the bot, join a voice channel, type /play. The Free plan costs nothing and needs no card.", de: "Bot einladen, Sprachkanal betreten, /play tippen. Der Free-Plan kostet nichts und braucht keine Karte." })}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <SmartLink link={LINKS.invite} className="btn btn-lg btn-flow" />
            <SmartLink link={second} className="btn btn-lg btn-line" />
          </div>
        </div>
        <Prop3D name={object} className="mx-auto -mb-10 w-56 md:-my-6 md:mb-0 md:w-full" />
      </div>
    </section>
  )
}
