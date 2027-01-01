"use client"

/** Small menus under the song. */
import { ChevronDown, SlidersHorizontal, Volume2 } from "lucide-react"
import { usePlayer } from "../player-context"
import { Choices, Popover, type Choice } from "../popover"
import { Face, Faces } from "../transport"
import type { Sound } from "../use-music"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { ROUND } from "./modes"

export function ChannelMenu() {
  const text = useText()
  const { state, loading, act } = usePlayer()
  const here = state?.channels.find((channel) => channel.id === state.channelId)
  if (loading) return <span aria-hidden className="h-11 w-44 rounded-full bg-foreground/10" />
  if (!here) return <p className="flex min-h-11 items-center text-foreground/65">{text({ en: "The bot is not in a voice channel", de: "Der Bot ist in keinem Sprachkanal" })}</p>
  const people = (count: number) => (count === 0 ? text({ en: "empty", de: "leer" }) : count === 1 ? text({ en: "1 person", de: "1 Person" }) : text({ en: `${count} people`, de: `${count} Leute` }))
  return (
    <Popover
      label={text({ en: `Voice channel ${here.name}, change`, de: `Sprachkanal ${here.name}, wechseln` })}
      title={false}
      buttonClass="flex min-h-11 max-w-full items-center gap-2.5 rounded-full border border-foreground/20 px-4 font-medium hover:border-primary hover:text-primary"
      button={<><Volume2 aria-hidden size={18} className="shrink-0" /> <span className="truncate">{here.name}</span> <ChevronDown aria-hidden size={17} className="shrink-0" /></>}
    >
      {(close) => (
        <Choices
          value={here.id}
          onPick={(channelId) => {
            close()
            const name = state?.channels.find((channel) => channel.id === channelId)?.name
            if (channelId !== here.id) void act("channel", { channelId }, { done: text({ en: `The bot moves to “${name}”`, de: `Der Bot zieht um nach „${name}“` }) })
          }}
          options={(state?.channels ?? []).map((channel) => ({ value: channel.id, name: channel.name, note: people(channel.listeners) }))}
        />
      )}
    </Popover>
  )
}

export function ListenerMenu() {
  const text = useText()
  const { state } = usePlayer()
  const people = state?.listeners ?? []
  if (!state?.connected) return null
  if (!people.length) return <p className="text-foreground/65">{state.listeners ? text({ en: "Nobody is listening", de: "Niemand hört zu" }) : null}</p>
  const label = people.length === 1 ? text({ en: "1 person is listening", de: "1 Person hört zu" }) : text({ en: `${people.length} people are listening`, de: `${people.length} Leute hören zu` })
  return (
    <Popover label={label} buttonClass="flex min-h-11 items-center gap-3 rounded-full pr-2 text-foreground/75 hover:text-foreground" named button={<><Faces people={people} /> <span className="max-sm:sr-only">{label}</span></>}>
      {() => (
        <>
          <p className="px-3 pb-1 pt-2 text-sm text-foreground/60">{label}</p>
          <ul>
            {people.map((person) => (
              <li key={person.id} className="flex items-center gap-3 px-3 py-1.5">
                <Face person={person} /> <span className="truncate font-medium">{person.name ?? text({ en: "Name unknown", de: "Name unbekannt" })}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Popover>
  )
}

export function SoundMenu() {
  const text = useText()
  const { state, act } = usePlayer()
  const sound = state?.sound ?? "off"
  const options: Array<Choice<Sound>> = [
    { value: "off", name: text({ en: "Off", de: "Aus" }), note: text({ en: "The way it was recorded", de: "So wie es aufgenommen wurde" }) },
    { value: "bass", name: text({ en: "More bass", de: "Mehr Bass" }), note: text({ en: "For parties and small speakers", de: "Für Partys und kleine Boxen" }) },
    { value: "voice", name: text({ en: "Clear voices", de: "Klare Stimmen" }), note: text({ en: "Singing and podcasts stand out", de: "Gesang und Podcasts treten hervor" }) },
    { value: "night", name: text({ en: "Night", de: "Nacht" }), note: text({ en: "Less bass, softer highs", de: "Weniger Bass, weichere Höhen" }) },
  ]
  const name = options.find((option) => option.value === sound)?.name
  const label = text({ en: `Sound: ${name}`, de: `Klang: ${name}` })
  return (
    <Popover label={label} up disabled={!state?.connected} buttonClass={cn(ROUND, sound !== "off" && "border-primary text-primary")} button={<SlidersHorizontal size={20} />}>
      {(close) => (
        <Choices
          value={sound}
          options={options}
          onPick={(mode) => {
            close()
            void act("sound", { mode }, { guess: { sound: mode }, done: mode === "off" ? text({ en: "Sound is back to normal", de: "Klang ist wieder normal" }) : text({ en: "Sound changed. You hear it in a few seconds.", de: "Klang geändert. In ein paar Sekunden hörst du es." }) })
          }}
        />
      )}
    </Popover>
  )
}
