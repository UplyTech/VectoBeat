"use client"

import { SmartLink } from "./smart-link"
import { Turning } from "./turning"
import { LINKS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"

/** End of the home page: everything is orange, and there is only one thing left to do. */
export function Finale() {
  const text = useText()
  return (
    <section id="finale" className="relative mt-[38vh] overflow-hidden bg-[#ff8a1e] text-[#1a0b02]">
      <Turning className="absolute -bottom-[34vw] -right-[18vw] w-[78vw] max-w-[1050px] md:-bottom-[26vw] md:w-[56vw]" />
      <div className="wrap relative flex min-h-[86dvh] flex-col justify-center py-24">
        <h2 className="max-w-[11ch] text-[3.4rem] font-extrabold leading-[0.94] sm:text-8xl lg:text-[8.5rem]">{text({ en: "Now it is your turn.", de: "Jetzt bist du dran." })}</h2>
        <p className="mt-7 max-w-[34ch] text-xl font-medium sm:text-2xl">
          {text({ en: "Invite the bot, join a voice channel, type /play. It costs nothing.", de: "Bot einladen, Sprachkanal betreten, /play tippen. Kostet nichts." })}
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <SmartLink link={LINKS.invite} className="btn btn-lg bg-[#1a0b02] text-white hover:bg-black" />
          <SmartLink link={LINKS.guide} className="btn btn-lg border-2 border-[#1a0b02] text-[#1a0b02] hover:bg-[#1a0b02] hover:text-white" />
        </div>
      </div>
    </section>
  )
}
