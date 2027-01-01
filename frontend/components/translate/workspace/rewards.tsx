"use client"

/** What translators get. */
import { useState, type FormEvent } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useCommunity } from "@/components/community/use-community"
import { Block } from "@/components/panel/ui"
import { nextStep } from "@/lib/community/translator-rules"
import type { Reward } from "@/lib/community/translators"
import { useLocale, useText } from "@/lib/ui-language"
import type { Server } from "./types"

export function Rewards({ reward, servers }: { reward: Reward; servers: Server[] }) {
  const text = useText()
  const locale = useLocale()
  const router = useRouter()
  const { ask, problem } = useCommunity()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ good: boolean; words: string } | null>(null)
  const step = nextStep(reward.texts)
  const take = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const guildId = new FormData(event.currentTarget).get("guildId")
    setBusy(true)
    setNote(null)
    try {
      const { until } = await ask<{ until: string }>("/api/community/servers", { method: "POST", data: { step: "translator-days", guildId } })
      const date = new Date(until).toLocaleDateString(locale, { dateStyle: "long" })
      setNote({ good: true, words: text({ en: `Your server has Pro until ${date}. It ends by itself.`, de: `Dein Server hat Pro bis zum ${date}. Es endet von selbst.` }) })
      router.refresh()
    } catch (error) {
      setNote({ good: false, words: problem(error) })
    }
    setBusy(false)
  }
  return (
    <Block title={text({ en: "Our thank-you", de: "Unser Dankeschön" })}>
      <p className="max-w-[62ch]">
        {reward.texts === 1 ? text({ en: "One of your texts is in use.", de: "Ein Text von dir ist im Einsatz." }) : text({ en: `${reward.texts.toLocaleString(locale)} of your texts are in use.`, de: `${reward.texts.toLocaleString(locale)} Texte von dir sind im Einsatz.` })}{" "}
        {step ? text({ en: `From ${step.texts.toLocaleString(locale)} on there are ${step.days} days of Pro for your server.`, de: `Ab ${step.texts.toLocaleString(locale)} gibt es ${step.days} Tage Pro für deinen Server.` }) : text({ en: "You have reached every step. Thank you.", de: "Du hast jede Stufe erreicht. Danke dir." })}{" "}
        <Link href="/achievements" className="text-primary underline underline-offset-4">{text({ en: "Your badge", de: "Dein Abzeichen" })}</Link>
      </p>
      {reward.days > 0 && servers.length > 0 && (
        <form onSubmit={take} className="mt-4 flex flex-wrap items-end gap-3">
          <label className="grid min-w-0 flex-1 basis-56 gap-1.5 font-medium">
            {text({ en: `${reward.days} days of Pro are ready. For which server?`, de: `${reward.days} Tage Pro liegen bereit. Für welchen Server?` })}
            <select name="guildId" className="field">{servers.map((server) => <option key={server.id} value={server.id}>{server.name}</option>)}</select>
          </label>
          <button type="submit" disabled={busy} className="btn btn-flow disabled:opacity-50">{text({ en: "Take them", de: "Einlösen" })}</button>
        </form>
      )}
      {reward.days > 0 && !servers.length && <p className="mt-3 max-w-[60ch] text-foreground/70">{text({ en: `${reward.days} days of Pro are ready for you, for a server that you run.`, de: `${reward.days} Tage Pro liegen für dich bereit, für einen Server, den du leitest.` })}</p>}
      {note && <p role="status" className={note.good ? "mt-3 text-foreground/80" : "mt-3 text-amber-300"}>{note.words}</p>}
    </Block>
  )
}
