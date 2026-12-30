"use client"

import { useEffect, useState } from "react"
import { SettingRow } from "@/components/panel/feature-settings"
import { Block, Switch } from "@/components/panel/ui"
import { codeOf, useBotWords } from "@/components/panel/use-music"
import { usePanelRequest } from "@/components/panel/use-panel-request"
import type { PersonalAuto } from "@/lib/personal-stats"
import { useText } from "@/lib/ui-language"

/** The greeting in the voice channel and the consent for games. Both hold on every server. */
export function MyGreeting() {
  const text = useText()
  const words = useBotWords()
  const request = usePanelRequest()
  const [own, setOwn] = useState<PersonalAuto | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const ask = async (step: string) => {
    try {
      const { result } = await request<{ result: PersonalAuto }>("/api/account/music-stats", { method: "POST", data: { step } })
      setOwn(result)
      setProblem(null)
    } catch (error) {
      setProblem(words(codeOf(error)))
    }
  }
  useEffect(() => {
    void ask("auto")
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the page opens
  }, [])

  const minutes = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
  const games = text({ en: "React to my games", de: "Auf meine Spiele reagieren" })
  return (
    <Block title={text({ en: "In the voice channel", de: "Im Sprachkanal" })} note={text({ en: "Only works on servers that have switched it on.", de: "Geht nur auf Servern, die es eingeschaltet haben." })}>
      {problem && <p role="alert" className="mb-3 text-amber-300">{problem}</p>}
      <SettingRow
        id="greeting"
        label={text({ en: "My greeting", de: "Meine Begrüßung" })}
        description={
          own?.greeting
            ? text({ en: `“${own.greeting.title}” from ${minutes(own.greeting.start)}, for ${own.greeting.seconds} seconds.`, de: `„${own.greeting.title}“ ab ${minutes(own.greeting.start)}, ${own.greeting.seconds} Sekunden lang.` })
            : text({ en: "None. Type /greeting set in Discord and choose up to 5 seconds of a song.", de: "Keine. Tippe in Discord /greeting set und such dir bis zu 5 Sekunden eines Liedes aus." })
        }
      >
        {own?.greeting && <button type="button" onClick={() => void ask("greeting-off")} className="btn btn-sm btn-line hover:border-red-400 hover:text-red-400">{text({ en: "Delete", de: "Löschen" })}</button>}
      </SettingRow>
      <SettingRow id="games" label={games} description={text({ en: "When you start a game, a server may change the music. We never store what you play.", de: "Startest du ein Spiel, darf ein Server die Musik anpassen. Was du spielst, speichern wir nie." })}>
        <Switch id="games" describedBy="games-hint" checked={own?.games ?? false} disabled={!own} onChange={(on) => void ask(on ? "games-on" : "games-off")} label={games} />
      </SettingRow>
    </Block>
  )
}
