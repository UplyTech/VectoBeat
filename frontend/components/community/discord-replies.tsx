"use client"

import { useState } from "react"
import type { Words } from "@/lib/i18n/translate"
import { useText } from "@/lib/ui-language"
import { useCommunity } from "./use-community"

type Choice = "name" | "anonymous" | "none"
const CHOICES: Array<[Choice, Words]> = [
  ["name", { en: "with my name", de: "mit meinem Namen" }],
  ["anonymous", { en: "without my name", de: "ohne meinen Namen" }],
  ["none", { en: "not at all", de: "gar nicht" }],
]

/** The same three choices as the buttons in the threads on Discord. */
export function DiscordReplies({ start }: { start: Choice }) {
  const text = useText()
  const { ask, problem } = useCommunity()
  const [value, setValue] = useState(start)
  const [failed, setFailed] = useState<string | null>(null)
  const choose = async (next: Choice) => {
    const before = value
    setValue(next)
    setFailed(null)
    try {
      await ask("/api/community/me", { method: "POST", data: { step: "discord-replies", value: next } })
    } catch (error) {
      setValue(before)
      setFailed(problem(error))
    }
  }
  return (
    <fieldset className="mt-9 text-lg">
      <legend>{text({ en: "My answers in the forum threads on Discord appear on the website", de: "Meine Antworten in den Forum-Threads auf Discord stehen auf der Website" })}</legend>
      <div className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
        {CHOICES.map(([choice, words]) => <label key={choice} className="flex min-h-10 items-center gap-2.5"><input type="radio" name="discord-replies" checked={value === choice} onChange={() => void choose(choice)} className="size-5 accent-primary" /> {text(words)}</label>)}
      </div>
      {failed && <p role="alert" className="mt-2 text-amber-300">{failed}</p>}
    </fieldset>
  )
}
