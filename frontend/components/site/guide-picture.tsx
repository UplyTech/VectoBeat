"use client"

import Image from "next/image"
import { Hash, Volume2 } from "lucide-react"
import { BotMessage } from "./bot-message"
import { DiscordInvite } from "./discord-invite"
import { QueueList } from "./queue-list"
import { BOT_PERMISSIONS } from "@/lib/bot-permissions"
import type { GuidePictureName } from "@/lib/guide"
import { discordInviteWords } from "@/lib/invite-words"
import { useText } from "@/lib/ui-language"

const PEOPLE = [
  { name: "Mila", tint: "#ff8a1e" },
  { name: "Kaya", tint: "#a874ff" },
]

/** What a step looks like in Discord. */
export function GuidePicture({ name, command }: { name: GuidePictureName; command?: string }) {
  const text = useText()
  if (name === "invite") return <DiscordInvite rights={BOT_PERMISSIONS.slice(0, 3).map((right) => text(right.name))} words={text(discordInviteWords)} />
  if (name === "voice") {
    return (
      <div role="img" aria-label={text({ en: "A voice channel with two people in it", de: "Ein Sprachkanal mit zwei Leuten darin" })} className="rounded-xl bg-[#232428] p-4 text-white/80">
        <div aria-hidden>
          <p className="flex items-center gap-2 px-2 py-1.5"><Hash size={19} className="text-white/50" />{text({ en: "music", de: "musik" })}</p>
          <p className="mt-1 flex items-center gap-2 rounded-md bg-white/10 px-2 py-1.5 font-semibold text-white"><Volume2 size={19} className="text-white/60" />{text({ en: "Living room", de: "Wohnzimmer" })}</p>
          <ul className="mt-2 space-y-2 pl-9">
            {PEOPLE.map((person) => (
              <li key={person.name} className="flex items-center gap-2.5"><span className="grid size-7 place-items-center rounded-full text-sm font-bold text-black" style={{ background: person.tint }}>{person.name[0]}</span>{person.name}</li>
            ))}
            <li className="flex items-center gap-2.5 text-white"><Image src="/logo.png" alt="" width={28} height={28} className="size-7 rounded-full ring-2 ring-emerald-400" />VectoBeat</li>
          </ul>
        </div>
      </div>
    )
  }
  const answers = {
    play: { title: text({ en: "Rooftop Static is playing", de: "Rooftop Static läuft" }), buttons: [text({ en: "Pause", de: "Pause" }), text({ en: "Skip", de: "Überspringen" }), text({ en: "Stop", de: "Stopp" })] },
    queue: { title: text({ en: "Queue", de: "Warteschlange" }) },
    rights: { title: text({ en: "Living room: everything I need is there", de: "Wohnzimmer: Alles da, was ich brauche" }) },
    dj: { title: text({ en: "The role Crew can now skip, stop and sort", de: "Die Rolle Crew darf jetzt überspringen, stoppen und sortieren" }) },
    saved: { title: text({ en: "Saved “friday” with 4 songs", de: "„friday“ mit 4 Liedern gespeichert" }) },
  }[name]
  return (
    <BotMessage command={command} title={answers.title} buttons={"buttons" in answers ? answers.buttons : undefined}>
      {name === "queue" && <QueueList />}
    </BotMessage>
  )
}
