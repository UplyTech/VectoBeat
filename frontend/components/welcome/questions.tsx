"use client"

import { useEffect, useRef, useState, type CSSProperties, type FormEvent, type ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { Pause, Play } from "lucide-react"
import { Choice, Progress } from "./parts"
import { usePreview } from "./use-preview"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { MOODS, QUESTIONS, STARTER_PLAYLIST, writeDraft, type WelcomeAnswers, type WelcomeDraft } from "@/lib/welcome"

export type WelcomeInfo = {
  setup: {
    channels: Array<{ id: string; name: string; listeners: number }>
    homeChannelId: string | null
    roles: Array<{ id: string; name: string; colour: string }>
    djRoles: string[]
    volume: number
    autoplay: boolean
  }
  skipMode: string
  includes: { playlists: boolean; autoplay: boolean }
}

/** Which answers belong to which question. */
const KEYS: Array<Array<keyof WelcomeAnswers>> = [["channelId"], ["skipMode", "djRoles"], ["volume"], ["mood"], ["autoplay"]]
export const CHANNEL_STEP = 0
export const SKIP_STEP = 1
/** Half of the change from one question to the next. Together it stays under 400 ms. */
const SLIDE_MS = 150

const SLEEVES: Record<string, string> = {
  party: "conic-gradient(from 210deg at 70% 30%, #ff5f7a, #ff8a1e, #f3c13a, #ff5f7a)",
  focus: "linear-gradient(160deg, #16324a 0 45%, #5ec8b8 45% 62%, #d9efe6 62%)",
  chill: "radial-gradient(circle at 30% 75%, #ffb07a 0 22%, #6d3bd1 23% 52%, #22143f 53%)",
  gaming: "repeating-linear-gradient(135deg, #8f5bff 0 9px, #17131c 9px 18px)",
}

/** What is already set on the server. Shown as the answer until somebody picks another one. */
const current = ({ setup, skipMode, includes }: WelcomeInfo): WelcomeAnswers => ({
  ...(setup.homeChannelId && setup.channels.some((channel) => channel.id === setup.homeChannelId) ? { channelId: setup.homeChannelId } : {}),
  ...(skipMode === "everyone" || skipMode === "vote" || skipMode === "dj" ? { skipMode } : {}),
  djRoles: setup.djRoles.filter((id) => setup.roles.some((role) => role.id === id)),
  volume: Math.min(100, setup.volume),
  ...(setup.autoplay && includes.autoplay ? { autoplay: true } : {}),
})

type Props = {
  guildId: string
  info: WelcomeInfo
  draft: WelcomeDraft
  problem: { step: number; words: string } | null
  saving: boolean
  onFinish: (answers: WelcomeAnswers) => void
}

export function Questions({ guildId, info, draft, problem, saving, onFinish }: Props) {
  const text = useText()
  const [step, setStep] = useState(draft.step)
  const [answers, setAnswers] = useState<WelcomeAnswers>(draft.answers)
  const [motion, setMotion] = useState<{ out: boolean; back: boolean } | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const timer = useRef(0)
  const { setup, includes } = info
  const shown = { ...current(info), ...answers }
  const volume = shown.volume ?? 100
  const preview = usePreview(volume)

  useEffect(() => () => window.clearTimeout(timer.current), [])
  // The new question gets the focus, so that the keyboard goes on there and it is read out.
  useEffect(() => heading.current?.focus({ preventScroll: true }), [step])

  const keep = (next: WelcomeAnswers, at = step) => {
    setAnswers(next)
    writeDraft(window.localStorage, guildId, { step: at, answers: next })
  }
  const pick = (change: WelcomeAnswers) => keep({ ...answers, ...change })

  const show = (next: number) => {
    preview.stop()
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setStep(next)
    const back = next < step
    setMotion({ out: true, back })
    timer.current = window.setTimeout(() => {
      setStep(next)
      setMotion({ out: false, back })
      timer.current = window.setTimeout(() => setMotion(null), SLIDE_MS)
    }, SLIDE_MS)
  }
  const leave = (next: WelcomeAnswers) => {
    if (motion || saving) return
    if (step === QUESTIONS - 1) {
      keep(next)
      preview.stop()
      return onFinish(next)
    }
    keep(next, step + 1)
    window.scrollTo({ top: 0 })
    show(step + 1)
  }
  const skip = () => leave(Object.fromEntries(Object.entries(answers).filter(([key]) => !KEYS[step].includes(key as keyof WelcomeAnswers))))
  const next = (event: FormEvent) => {
    event.preventDefault()
    if (answered) leave({ ...answers, ...Object.fromEntries(KEYS[step].filter((key) => shown[key] !== undefined).map((key) => [key, shown[key]])) })
  }
  const back = () => {
    if (motion || saving) return
    keep(answers, step - 1)
    show(step - 1)
  }

  const answered = [shown.channelId !== undefined, shown.skipMode === "dj" ? Boolean(shown.djRoles?.length) : Boolean(shown.skipMode), true, Boolean(shown.mood), shown.autoplay !== undefined][step]
  const toggleRole = (id: string) => {
    const roles = shown.djRoles ?? []
    pick({ skipMode: "dj", djRoles: roles.includes(id) ? roles.filter((role) => role !== id) : [...roles, id] })
  }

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
              <p className="mt-0.5 text-[15px] text-foreground/65">{text({ en: "This role also stops and sorts the music.", de: "Diese Rolle darf die Musik auch stoppen und sortieren." })}</p>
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
        ? text({ en: `The bot looks for songs that fit and saves them as the playlist “${STARTER_PLAYLIST}”.`, de: `Der Bot sucht passende Songs und speichert sie als Playlist „${STARTER_PLAYLIST}“.` })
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
      title: text({ en: "And after the last song?", de: "Und nach dem letzten Song?" }),
      note: includes.autoplay
        ? text({ en: "This is about the moment when the queue is empty.", de: "Es geht um den Moment, in dem die Warteschlange leer ist." })
        : text({ en: "Going on by itself is part of the Pro plan. On your plan the music stops when the queue is empty.", de: "Von allein weiterspielen gehört zum Pro-Plan. In deinem Plan ist Schluss, wenn die Warteschlange leer ist." }),
      body: (
        <div className="grid gap-2.5">
          <Choice name="autoplay" disabled={!includes.autoplay} checked={includes.autoplay && shown.autoplay === true} onChange={() => pick({ autoplay: true })} title={text({ en: "Keep playing similar music", de: "Ähnliche Musik weiterspielen" })} note={includes.autoplay ? text({ en: "The bot picks songs that fit your last ones", de: "Der Bot sucht Songs aus, die zu euren letzten passen" }) : text({ en: "Needs Pro", de: "Braucht Pro" })} />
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
  const question = questions[step]
  const last = step === QUESTIONS - 1

  return (
    <div className="my-auto pt-24 sm:pt-6 lg:pr-56">
      <div className="relative mx-auto max-w-3xl">
        {/* The record looks out of its sleeve and turns a little further with every question. */}
        <div aria-hidden className="absolute -top-20 right-3 size-52 sm:hidden lg:-right-48 lg:top-1/2 lg:block lg:size-[26rem] lg:-translate-y-1/2">
          <div className="h-full w-full transition-transform duration-300 motion-reduce:transition-none" style={{ transform: `rotate(${step * 24}deg)` }}>
            <Image src="/3d/record-08.webp" alt="" width={640} height={640} priority className={cn("h-full w-full object-contain", preview.playing && "record-spin")} />
          </div>
        </div>
        <form onSubmit={next} aria-busy={saving} data-motion={motion ? `${motion.out ? "out" : "in"}${motion.back ? "-back" : ""}` : undefined} className="sleeve relative rounded-2xl border border-border bg-card p-5 shadow-[0_30px_80px_-30px_#000] sm:p-9">
          <Progress step={step} total={QUESTIONS} label={text({ en: `Question ${step + 1} of ${QUESTIONS}`, de: `Frage ${step + 1} von ${QUESTIONS}` })} />
          <h1 id="welcome-question" ref={heading} tabIndex={-1} className="mt-6 text-3xl font-extrabold outline-none sm:text-5xl">
            {question.title}
          </h1>
          <p id="welcome-note" className="mt-3 max-w-[56ch] text-[17px] text-foreground/75">
            {question.note}
          </p>
          <div role="group" aria-labelledby="welcome-question" aria-describedby="welcome-note" className="mt-7">
            {question.body}
          </div>
          {problem?.step === step && (
            <p role="alert" className="mt-5 text-amber-300">
              {problem.words}
            </p>
          )}
          {/* In reading order "next" comes first, because it is what most people want. */}
          <div className="mt-8 flex flex-row-reverse flex-wrap items-center justify-between gap-3">
            <span className="flex flex-row-reverse flex-wrap gap-2 max-sm:w-full">
              <button type="submit" disabled={!answered || saving} className="btn btn-lg btn-flow disabled:opacity-45 disabled:hover:transform-none max-sm:flex-1">
                {saving ? text({ en: "Saving …", de: "Wird gespeichert …" }) : last ? text({ en: "Save", de: "Speichern" }) : text({ en: "Next", de: "Weiter" })}
              </button>
              <button type="button" onClick={skip} disabled={saving} className="btn btn-lg btn-line max-sm:flex-1">
                {text({ en: "Skip", de: "Auslassen" })}
              </button>
            </span>
            {step > 0 && (
              <button type="button" onClick={back} disabled={saving} className="btn btn-lg btn-quiet max-sm:w-full">
                {text({ en: "Back", de: "Zurück" })}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  )
}
