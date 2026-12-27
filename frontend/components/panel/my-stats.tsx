"use client"

import { useEffect, useState } from "react"
import { Switch } from "./ui"
import { codeOf, useBotWords } from "./use-music"
import { usePanelRequest } from "./use-panel-request"
import { useLocale, useText } from "@/lib/ui-language"
import type { PersonalStats } from "@/lib/personal-stats"

type Step = "show" | "on" | "off" | "delete"

/** Everyone decides alone whether songs are counted under their name. It is off at first and applies to every server. */
export function MyStats({ onChange }: { onChange?: () => void }) {
  const text = useText()
  const locale = useLocale()
  const words = useBotWords()
  const request = usePanelRequest()
  const [own, setOwn] = useState<PersonalStats | null>(null)
  const [note, setNote] = useState<{ message: string; failed?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)

  const ask = async (step: Step, done?: string) => {
    setBusy(true)
    try {
      const { result } = await request<{ result: PersonalStats }>("/api/account/music-stats", { method: "POST", data: { step } })
      setOwn(result)
      setNote(done ? { message: done } : null)
      if (done) onChange?.()
    } catch (error) {
      setNote({ message: words(codeOf(error)), failed: true })
    } finally {
      setBusy(false)
    }
  }
  useEffect(() => {
    void ask("show")
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, [])

  const label = text({ en: "Count my songs under my name", de: "Meine Lieder unter meinem Namen zählen" })
  return (
    <div>
      <div className="flex items-center justify-between gap-5">
        <span className="font-semibold">{label}</span>
        <Switch
          checked={own?.on ?? false}
          disabled={!own || busy}
          onChange={(on) => void ask(on ? "on" : "off", on ? text({ en: "Switched on. Songs count from now on.", de: "Eingeschaltet. Gezählt wird ab jetzt." }) : text({ en: "Switched off, and your counts are deleted.", de: "Ausgeschaltet, und deine Zahlen sind gelöscht." }))}
          label={label}
        />
      </div>
      <p className="mt-1.5 text-[15px] text-foreground/70">
        {own?.on && own.since
          ? text({
              en: `Since ${new Date(own.since).toLocaleDateString(locale, { dateStyle: "long" })} you have added ${own.songs} songs on all your servers. Your name is in their statistics.`,
              de: `Seit dem ${new Date(own.since).toLocaleDateString(locale, { dateStyle: "long" })} hast du auf allen deinen Servern ${own.songs} Lieder hinzugefügt. Dein Name steht dort in der Statistik.`,
            })
          : text({ en: "Off means: your songs only count in the sum, without your name. This applies to all servers. In Discord it is /privacy stats.", de: "Aus heißt: Deine Lieder zählen nur in der Summe, ohne deinen Namen. Das gilt für alle Server. In Discord geht es mit /privacy stats." })}
      </p>
      <button
        type="button"
        disabled={busy}
        onClick={() => void ask("delete", text({ en: "Deleted. Your counts are gone, and no song history names you any more.", de: "Gelöscht. Deine Zahlen sind weg, und kein Lied-Verlauf nennt dich mehr." }))}
        className="btn btn-sm btn-line mt-3 hover:border-red-400 hover:text-red-400 disabled:opacity-50"
      >
        {text({ en: "Delete me from counts and song histories", de: "Mich aus Zahlen und Lied-Verläufen löschen" })}
      </button>
      <p role="status" className={note ? `mt-2.5 ${note.failed ? "text-amber-300" : "text-emerald-400"}` : "sr-only"}>{note?.message}</p>
    </div>
  )
}
