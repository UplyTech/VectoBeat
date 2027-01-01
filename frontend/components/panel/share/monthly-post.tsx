"use client"

/** Post the review every month. */
import { Switch } from "../ui"
import { useBotAction } from "../use-bot"
import { useText } from "@/lib/ui-language"
import type { Post, Answer } from "./use-slides"

export function MonthlyPost({ guildId, options, channels, onChange }: { guildId: string; options: Post; channels: Answer["textChannels"]; onChange: () => Promise<void> }) {
  const text = useText()
  const { run, say } = useBotAction(guildId)
  const known = channels.some((channel) => channel.id === options.channelId)
  const label = text({ en: "Post a message on the first of every month", de: "Am Ersten jedes Monats eine Nachricht posten" })
  const save = async (next: Post) => {
    if (!(await run("recap-options", next))) return
    await onChange()
    say(text({ en: "Saved", de: "Gespeichert" }), async () => {
      await run("recap-options", options)
      await onChange()
    })
  }
  return (
    <section className="border-t border-border pt-6">
      <div className="flex items-center justify-between gap-5">
        <h2 className="font-sans text-lg font-semibold tracking-normal">{label}</h2>
        <Switch checked={options.on} disabled={!channels.length} onChange={(on) => void save({ on, channelId: known ? options.channelId : (channels[0]?.id ?? null) })} label={label} />
      </div>
      <p className="mt-1.5 text-foreground/70">
        {channels.length
          ? text({ en: "The bot writes one short message at noon with the number of songs and a link to these pictures. In December it is about the whole year.", de: "Der Bot schreibt mittags eine kurze Nachricht mit der Zahl der Lieder und einem Link zu diesen Bildern. Im Dezember geht es ums ganze Jahr." })
          : text({ en: "The bot may not write in any text channel. Give it “Send Messages” first.", de: "Der Bot darf in keinem Textkanal schreiben. Gib ihm zuerst „Nachrichten senden“." })}
      </p>
      {options.on && (
        <label className="mt-3 grid max-w-xs gap-1.5 font-medium">
          {text({ en: "Channel", de: "Kanal" })}
          <select value={known ? options.channelId! : ""} onChange={(event) => void save({ on: true, channelId: event.target.value })} className="field">
            <option value="" disabled>{text({ en: "Please choose", de: "Bitte wählen" })}</option>
            {channels.map((channel) => <option key={channel.id} value={channel.id}># {channel.name}</option>)}
          </select>
        </label>
      )}
    </section>
  )
}
