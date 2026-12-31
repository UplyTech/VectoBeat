"use client"

import { useEffect, useState } from "react"
import { useCommunity } from "@/components/community/use-community"
import { useLocale, useText } from "@/lib/ui-language"

type Launch = { places: number | null; taken: boolean }

/** A month of Pro for the first hundred servers. Gone once it was taken or none is left. */
export function LaunchGift({ guildId }: { guildId: string }) {
  const text = useText()
  const locale = useLocale()
  const { ask, problem } = useCommunity()
  const [launch, setLaunch] = useState<Launch | null>(null)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  useEffect(() => {
    let here = true
    ask<Launch>("/api/community/servers", { data: { guildId } }).then((answer) => here && setLaunch(answer), () => undefined)
    return () => void (here = false)
  }, [ask, guildId])

  const take = async () => {
    setBusy(true)
    try {
      const { until } = await ask<{ until: string }>("/api/community/servers", { method: "POST", data: { step: "launch", guildId } })
      const day = new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(new Date(until))
      setNote(text({ en: `Yours. Your server has Pro until ${day}, and it ends by itself.`, de: `Gehört dir. Dein Server hat Pro bis zum ${day}, und es endet von selbst.` }))
    } catch (error) {
      setNote(problem(error))
    }
    setBusy(false)
  }
  if (!launch?.places || launch.taken) return null
  return (
    <section className="mb-9 rounded-2xl border border-primary/60 bg-[#33166b] p-5 text-white sm:p-7">
      <h2 className="text-2xl font-extrabold sm:text-3xl">{text({ en: "One month of Pro, from us", de: "Ein Monat Pro, von uns" })}</h2>
      {note ? <p role="status" className="mt-2 text-lg">{note}</p> : (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
          <p className="max-w-[52ch] text-lg">{launch.places === 1 ? text({ en: "For the first hundred servers. One place is left. No contract, nothing renews.", de: "Für die ersten hundert Server. Ein Platz ist noch frei. Kein Vertrag, nichts verlängert sich." }) : text({ en: `For the first hundred servers. ${launch.places} places are left. No contract, nothing renews.`, de: `Für die ersten hundert Server. ${launch.places} Plätze sind noch frei. Kein Vertrag, nichts verlängert sich.` })}</p>
          <span className="on-orange"><button type="button" disabled={busy} onClick={() => void take()} className="btn btn-flow disabled:opacity-60">{text({ en: "Take it", de: "Nehmen" })}</button></span>
        </div>
      )}
    </section>
  )
}
