"use client"

import { useState } from "react"
import Link from "next/link"
import { Check } from "lucide-react"
import { Choice, SettingRow, SettingsLoading } from "./feature-settings"
import { SIGNS, suggest, type Habits } from "./move"
import { PlaylistImport, type Imported } from "./playlist-import"
import { settingName, settingValue } from "./setting-words"
import { Block, ViewHeader } from "./ui"
import type { ServerSettingsState } from "./use-server-settings"
import type { MembershipTier } from "@/lib/memberships"
import { useText, useTr } from "@/lib/ui-language"

/** For servers that come from another music bot: playlists by link, the usual sign and the usual behaviour. */
export function MoveView({ guildId, tier, state, onOpen }: { guildId: string; tier: MembershipTier; state: ServerSettingsState; onOpen: (_view: string) => void }) {
  const text = useText()
  const tr = useTr()
  const [taken, setTaken] = useState<Imported[]>([])
  const [adding, setAdding] = useState(true)
  const [habits, setHabits] = useState<Habits>({})
  const answer = (part: Partial<Habits>) => setHabits((old) => ({ ...old, ...part }))
  const { changes, needsPlan } = suggest(habits, state.settings, tier)
  const keys = Object.keys(changes) as Array<keyof typeof changes>
  const row = <V extends string | boolean>(name: keyof Habits, options: Array<[V, string]>) =>
    options.map(([value, label]) => <Choice key={String(value)} on={habits[name] === value} onClick={() => answer({ [name]: habits[name] === value ? undefined : value })}>{label}</Choice>)

  return (
    <>
      <ViewHeader
        title={text({ en: "Moving in", de: "Umzug" })}
        intro={text({ en: "You come from another music bot? Bring what you are used to. Both bots can stay on the server for a while.", de: "Ihr kommt von einem anderen Musikbot? Nehmt mit, was ihr gewohnt seid. Beide Bots können eine Weile auf dem Server bleiben." })}
      />
      <div className="space-y-5">
        {tier === "free" ? (
          <Block title={text({ en: "Your playlists", de: "Eure Playlists" })}>
            <p className="max-w-[62ch] text-foreground/80">
              {text({ en: "Put the link of a playlist behind /play, and all its songs are in the queue. Saving playlists here comes with Starter.", de: "Setzt den Link einer Playlist hinter /play, dann sind alle Lieder in der Warteschlange. Playlists hier speichern gehört zu Starter." })}
            </p>
          </Block>
        ) : (
          <section>
            {adding && (
              <PlaylistImport
                key={taken.length}
                guildId={guildId}
                start=""
                onClose={() => setAdding(false)}
                onDone={(list) => setTaken((old) => [...old, list])}
              />
            )}
            {(taken.length > 0 || !adding) && (
              <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
                <ul className="space-y-1.5">
                  {taken.map((list) => (
                    <li key={list.name} className="flex items-center gap-2.5">
                      <Check aria-hidden size={18} className="shrink-0 text-emerald-400" />
                      <span><span className="font-semibold">{list.title}</span> <span className="text-foreground/65">{text({ en: `${list.count} songs`, de: `${list.count} Lieder` })}</span></span>
                    </li>
                  ))}
                </ul>
                <div className={taken.length ? "mt-4 flex flex-wrap gap-2.5" : "flex flex-wrap gap-2.5"}>
                  {!adding && <button type="button" onClick={() => setAdding(true)} className="btn btn-line">{text({ en: "Take over a playlist", de: "Playlist übernehmen" })}</button>}
                  {taken.length > 0 && <button type="button" onClick={() => onOpen("playlists")} className="btn btn-line">{text({ en: "To the playlists", de: "Zu den Playlists" })}</button>}
                </div>
              </div>
            )}
          </section>
        )}

        {state.loading ? (
          <SettingsLoading />
        ) : (
          <Block title={text({ en: "How was it with the old bot?", de: "Wie war es beim alten Bot?" })} note={text({ en: "Answer what you know. We turn it into settings.", de: "Beantwortet, was ihr wisst. Wir machen Einstellungen daraus." })}>
            <SettingRow id="move-sign" label={text({ en: "Commands began with", de: "Befehle fingen an mit" })} description={text({ en: "As long as both bots are here, different signs are better, or both will answer.", de: "Solange beide Bots da sind, nehmt lieber verschiedene Zeichen, sonst antworten beide." })}>
              <div id="move-sign" role="group" aria-label={text({ en: "Commands began with", de: "Befehle fingen an mit" })} className="flex flex-wrap items-center gap-2">
                {row("sign", SIGNS.map((sign) => [sign, sign]))}
                <input aria-label={text({ en: "Another sign", de: "Anderes Zeichen" })} placeholder={text({ en: "other", de: "anderes" })} maxLength={5} value={habits.sign && !(SIGNS as readonly string[]).includes(habits.sign) ? habits.sign : ""} onChange={(event) => answer({ sign: event.target.value.trim() || undefined })} className="field w-24" />
              </div>
            </SettingRow>
            <SettingRow id="move-messages" label={text({ en: "Messages about the songs", de: "Nachrichten zu den Liedern" })}>
              <div id="move-messages" role="group" aria-label={text({ en: "Messages about the songs", de: "Nachrichten zu den Liedern" })} className="flex flex-wrap gap-2">
                {row("messages", [["per_song", text({ en: "One per song", de: "Eine pro Lied" })], ["one", text({ en: "One that changes", de: "Eine, die sich ändert" })]])}
              </div>
            </SettingRow>
            <SettingRow id="move-skip" label={text({ en: "Skipping was for", de: "Überspringen durften" })}>
              <div id="move-skip" role="group" aria-label={text({ en: "Skipping was for", de: "Überspringen durften" })} className="flex flex-wrap gap-2">
                {row("skip", [["everyone", text({ en: "everyone", de: "alle" })], ["vote", text({ en: "a vote", de: "per Abstimmung" })], ["dj", text({ en: "only DJs", de: "nur DJs" })]])}
              </div>
            </SettingRow>
            <SettingRow id="move-stays" label={text({ en: "When the channel was empty", de: "War der Kanal leer," })}>
              <div id="move-stays" role="group" aria-label={text({ en: "When the channel was empty", de: "War der Kanal leer" })} className="flex flex-wrap gap-2">
                {row("stays", [[false, text({ en: "it left", de: "ging er" })], [true, text({ en: "it stayed", de: "blieb er" })]])}
              </div>
            </SettingRow>

            <div role="status" className="mt-5">
              {keys.length > 0 ? (
                <>
                  <p className="font-semibold">{text({ en: "Then we would change this:", de: "Dann würden wir das ändern:" })}</p>
                  <ul className="mt-2 space-y-1">
                    {keys.map((key) => (
                      <li key={key}>
                        {settingName(key, tr)}: <span className="text-foreground/60 line-through">{settingValue(key, state.settings[key], text, tr)}</span> <span className="font-semibold">{settingValue(key, changes[key], text, tr)}</span>
                      </li>
                    ))}
                  </ul>
                  <button type="button" onClick={() => state.change(changes)} className="btn btn-flow mt-4">{text({ en: "Apply", de: "Übernehmen" })}</button>
                </>
              ) : Object.values(habits).some((value) => value !== undefined) && !needsPlan.length ? (
                <p>{text({ en: "VectoBeat already does it like that.", de: "So macht es VectoBeat schon." })}</p>
              ) : (
                !needsPlan.length && <p className="text-foreground/65">{text({ en: "Nothing changes before you confirm it.", de: "Es ändert sich nichts, bevor ihr es bestätigt." })}</p>
              )}
              {needsPlan.length > 0 && (
                <p className="mt-3 text-foreground/70">
                  {text({ en: "Comes with Starter:", de: "Gehört zu Starter:" })} {needsPlan.map((key) => settingName(key, tr)).join(", ")}
                </p>
              )}
            </div>
          </Block>
        )}
        <p className="text-foreground/70">
          {text({ en: "Not sure yet?", de: "Noch nicht sicher?" })}{" "}
          <Link href="/compare" className="font-semibold text-primary underline-offset-4 hover:underline">{text({ en: "Nine questions compare both bots", de: "Neun Fragen vergleichen beide Bots" })}</Link>
        </p>
      </div>
    </>
  )
}
