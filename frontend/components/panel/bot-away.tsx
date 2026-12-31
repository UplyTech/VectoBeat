"use client"

import { useEffect, useState, useSyncExternalStore } from "react"
import Link from "next/link"
import { usePlayer } from "./player-context"
import { Skull } from "@/components/site/skull"
import { useLocale, useText } from "@/lib/ui-language"

const onLine = (listen: () => void) => {
  window.addEventListener("online", listen)
  window.addEventListener("offline", listen)
  return () => {
    window.removeEventListener("online", listen)
    window.removeEventListener("offline", listen)
  }
}

/** The mascot, asleep. Without its pictures nothing is shown instead of a broken frame. */
function Asleep() {
  const [there, setThere] = useState(false)
  useEffect(() => {
    const picture = new Image()
    picture.onload = () => setThere(true)
    picture.src = "/3d/skull-sleep-00.webp"
  }, [])
  return there ? <Skull mood="sleep" className="w-20 shrink-0 sm:w-28" /> : null
}

/** Says that the bot does not answer and how old the picture on the page is. */
export function BotAway() {
  const text = useText()
  const locale = useLocale()
  const { away, lastAnswer, problem, state } = usePlayer()
  const online = useSyncExternalStore(onLine, () => navigator.onLine, () => true)
  if (problem && !state) return <p role="alert" className="mb-5 rounded-xl border border-amber-400/50 bg-amber-400/10 px-5 py-4">{problem}</p>
  if (!away) return null
  const today = lastAnswer?.toDateString() === new Date().toDateString()
  const time = lastAnswer?.toLocaleString(locale, { timeStyle: "short", ...(today ? {} : { dateStyle: "medium" }) })
  return (
    <div role="status" className="mb-5 flex items-center gap-4 rounded-2xl border border-amber-400/40 bg-[#2b1459] p-4 sm:gap-6 sm:p-5">
      <Asleep />
      <div className="min-w-0">
        <p className="text-lg font-semibold sm:text-xl">{online ? text({ en: "The bot is not answering", de: "Der Bot antwortet gerade nicht" }) : text({ en: "You are offline", de: "Du bist offline" })}</p>
        <p className="mt-1 text-foreground/75">
          {time ? text({ en: `Last answer: ${time}. What you see below is from then.`, de: `Letzte Antwort: ${time}. Was du unten siehst, ist von da.` }) : text({ en: "We keep asking. As soon as it is back, everything appears here.", de: "Wir fragen weiter nach. Sobald er wieder da ist, erscheint hier alles." })}
        </p>
        <Link href="/status" className="mt-1 inline-flex min-h-11 items-center font-semibold text-primary hover:underline">
          {text({ en: "Look at the status", de: "Status ansehen" })}
        </Link>
      </div>
    </div>
  )
}
