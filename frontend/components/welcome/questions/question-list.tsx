"use client"

/** The questions in order. */
import type { CSSProperties, ReactNode } from "react"
import Link from "next/link"
import { Pause, Play } from "lucide-react"
import { Choice } from "../parts"
import { MOODS, STARTER_PLAYLIST, type WelcomeAnswers } from "@/lib/welcome"
import type { Words } from "@/lib/i18n/translate"
import { current, SLEEVES, type WelcomeInfo } from "./types"

export const questionList = ({ text, shown, pick, setup, toggleRole, volume, preview, includes }: {
  text: <T>(value: Words<T>) => T
  shown: ReturnType<typeof current> & WelcomeAnswers
  pick: (change: WelcomeAnswers) => void
  setup: WelcomeInfo["setup"]
  toggleRole: (id: string) => void
  volume: number
  preview: { playing: boolean; toggle: () => Promise<void>; stop: () => void; }
  includes: { playlists: boolean; autoplay: boolean; }
}) => {
  const questions: Array<{ title: string; note: string; body: ReactNode }> = [
    {
      title: text({ en: "Where do you usually sit?", de: "Wo sitzt ihr meistens?" }),
      note: text({ en: "Music you start in the browser plays there. With /play the bot always comes to you.", de: "Dort spielt Musik, die du im Browser startest. Bei /play kommt der Bot immer zu dir." }),
      body: (
        <div className="-mx-1 grid max-h-[46vh] gap-2.5 overflow-y-auto p-1">
          <Choice name="channel" checked={shown.channelId === null} onChange={() => pick({ channelId: null })} title={text({ en: "Wherever we are", de: "Da, wo wir gerade sind" })} note={text({ en: "The bot takes the channel with the most people", de: "Der Bot nimmt den Kanal mit den meisten Leuten" })} />
          {setup.channels.map((channel) => (
            <Choice key={channel.id} name="channel" checked={shown.channelId === channel.id} onChange={() => pick({ channelId: channel.id })} title={channel.name} note={channel.listeners === 0 ? undefined : channel.listeners === 1 ? text({ en: "1 person is there now", de: "Gerade ist 1 Person da" }) : text({ en: `${channel.listeners} people are there now`, de: `Gerade sind ${channel.listeners} Leute da` })} />
          ))}
        </div>
      ),
    },
    {
      title: text({ en: "Who may skip?", de: "Wer darf überspringen?" }),
      note: text({ en: "You and everyone else who manages the server can always skip.", de: "Du und alle, die den Server verwalten, dürfen es immer." }),
      body: (
        <div className="grid gap-2.5">
          <Choice name="skip" checked={shown.skipMode === "everyone"} onChange={() => pick({ skipMode: "everyone" })} title={text({ en: "Everyone", de: "Alle" })} note={text({ en: "One /skip is enough", de: "Ein /skip reicht" })} />
          <Choice name="skip" checked={shown.skipMode === "vote"} onChange={() => pick({ skipMode: "vote" })} title={text({ en: "We vote", de: "Wir stimmen ab" })} note={text({ en: "More than half of the listeners have to want it", de: "Mehr als die Hälfte der Zuhörer muss es wollen" })} />
          <Choice name="skip" disabled={!setup.roles.length} checked={shown.skipMode === "dj"} onChange={() => pick({ skipMode: "dj" })} title={text({ en: "Only the DJ role", de: "Nur die DJ-Rolle" })} note={setup.roles.length ? text({ en: "You choose which role that is", de: "Welche Rolle das ist, bestimmst du" }) : text({ en: "Your server has no roles yet. You create them in Discord under Server settings, Roles.", de: "Dein Server hat noch keine Rollen. Du legst sie in Discord unter Servereinstellungen, Rollen an." })} />
          {shown.skipMode === "dj" && setup.roles.length > 0 && (
            <fieldset className="mt-2">
              <legend className="font-semibold">{text({ en: "Which role is the DJ?", de: "Welche Rolle ist der DJ?" })}</legend>
              <p className="mt-0.5 text-base text-foreground/65">{text({ en: "This role also stops and sorts the music.", de: "Diese Rolle darf die Musik auch stoppen und sortieren." })}</p>
              <div className="-mx-1 mt-3 grid max-h-[34vh] gap-2 overflow-y-auto p-1 sm:grid-cols-2">
                {setup.roles.map((role) => (
                  <Choice key={role.id} type="checkbox" name="role" checked={Boolean(shown.djRoles?.includes(role.id))} onChange={() => toggleRole(role.id)} title={role.name} art={<span aria-hidden className="size-4 shrink-0 rounded-full" style={{ background: role.colour === "#000000" ? "#99aab5" : role.colour }} />} />
                ))}
              </div>
            </fieldset>
          )}
        </div>
      ),
    },
    {
      title: text({ en: "How loud should it start?", de: "Wie laut soll es losgehen?" }),
      note: text({ en: "Each of you can still turn the bot up or down in Discord, just for yourself.", de: "Lauter oder leiser drehen kann den Bot in Discord danach immer noch jeder für sich." }),
      body: (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <output htmlFor="welcome-volume" className="font-display text-6xl font-extrabold tabular-nums sm:text-7xl">
              {volume} %
            </output>
            <button type="button" onClick={() => void preview.toggle()} className="btn btn-lg btn-line">
              {preview.playing ? <Pause size={20} aria-hidden /> : <Play size={20} aria-hidden />}
              {preview.playing ? text({ en: "Stop", de: "Stopp" }) : text({ en: "Listen", de: "Probe hören" })}
            </button>
          </div>
          <input id="welcome-volume" type="range" min={0} max={100} step={1} value={volume} aria-label={text({ en: "Volume at the start", de: "Lautstärke am Anfang" })} aria-valuetext={`${volume} %`} onChange={(event) => pick({ volume: Number(event.target.value) })} className="slider slider-lg mt-8 w-full" style={{ "--fill": `${volume}%` } as CSSProperties} />
        </div>
      ),
    },
    {
      title: text({ en: "What do you want to start with?", de: "Womit wollt ihr anfangen?" }),
      note: includes.playlists
        ? text({ en: `The bot looks for songs that fit and saves them as the playlist “${STARTER_PLAYLIST}”.`, de: `Der Bot sucht passende Lieder und speichert sie als Playlist „${STARTER_PLAYLIST}“.` })
        : text({ en: "At the end you get a /play command that fits. Your plan has no saved playlists, they come with Starter.", de: "Am Ende bekommst du einen passenden /play-Befehl. Gespeicherte Playlists hat dein Plan nicht, die kommen mit Starter." }),
      body: (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {MOODS.map((mood) => (
            <Choice key={mood.id} name="mood" checked={shown.mood === mood.id} onChange={() => pick({ mood: mood.id })} title={text(mood.name)} note={text(mood.note)} art={<span aria-hidden className="size-16 shrink-0 rounded-md" style={{ background: SLEEVES[mood.id] }} />} />
          ))}
        </div>
      ),
    },
    {
      title: text({ en: "And after the last song?", de: "Und nach dem letzten Lied?" }),
      note: includes.autoplay
        ? text({ en: "This is about the moment when the queue is empty.", de: "Es geht um den Moment, in dem die Warteschlange leer ist." })
        : text({ en: "Going on by itself is part of the Pro plan. On your plan the music stops when the queue is empty.", de: "Von allein weiterspielen gehört zum Pro-Plan. In deinem Plan ist Schluss, wenn die Warteschlange leer ist." }),
      body: (
        <div className="grid gap-2.5">
          <Choice name="autoplay" disabled={!includes.autoplay} checked={includes.autoplay && shown.autoplay === true} onChange={() => pick({ autoplay: true })} title={text({ en: "Keep playing similar music", de: "Ähnliche Musik weiterspielen" })} note={includes.autoplay ? text({ en: "The bot picks songs that fit your last ones", de: "Der Bot sucht Lieder aus, die zu euren letzten passen" }) : text({ en: "Needs Pro", de: "Braucht Pro" })} />
          <Choice name="autoplay" checked={shown.autoplay === false} onChange={() => pick({ autoplay: false })} title={text({ en: "Then it is quiet", de: "Dann ist Ruhe" })} note={text({ en: "Until somebody types /play again", de: "Bis wieder jemand /play tippt" })} />
          {!includes.autoplay && (
            <Link href="/pricing#pro" target="_blank" className="mt-1 inline-flex min-h-11 items-center self-start font-medium text-primary underline-offset-4 hover:underline">
              {text({ en: "See what Pro costs", de: "Ansehen, was Pro kostet" })}
            </Link>
          )}
        </div>
      ),
    },
  ]

  return questions
}
