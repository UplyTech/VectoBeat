"use client"

import { commandLine } from "@/lib/command-names"
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import { Pause, Play, SkipForward, Square } from "lucide-react"
import { useText, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { deck } from "@/lib/sound/deck"
import { loopSeconds, tuneById, TUNES, type Tune } from "@/lib/sound/tunes"
import { useDeck } from "@/lib/sound/use-deck"
import { calm } from "@/lib/motion"
import type { Entry } from "./discord-demo/data"
import { useDemoClock } from "./discord-demo/use-demo-clock"
import { useDemoCommands } from "./discord-demo/use-demo-commands"
import { DemoServer } from "./discord-demo/demo-server"
import { DemoChat } from "./discord-demo/demo-chat"
import { DemoInput } from "./discord-demo/demo-input"

/** A small Discord channel. Whoever types /play really hears music. */
export function DiscordDemo({ className }: { className?: string }) {
  const text = useText()
  const language = useUiLanguage()
  const [entries, setEntries] = useState<Entry[]>([])
  /** What comes after the song on the deck. */
  const [next, setNext] = useState<Tune[]>([])
  const { tune: current, playing, failed } = useDeck()
  const paused = Boolean(current) && !playing
  const [elapsed, setElapsed] = useState(0)
  const [value, setValue] = useState("")
  const [lines, setLines] = useState(0)
  const touched = useRef(false)
  const asked = useRef(false)
  const heard = useRef(0)
  const chat = useRef<HTMLDivElement>(null)
  const counter = useRef(1)

  const add = useCallback((...items: Array<Entry extends infer E ? (E extends Entry ? Omit<E, "id"> : never) : never>) => {
    setEntries((old) => [...old, ...items.map((item) => ({ ...item, id: counter.current++ }) as Entry)].slice(-12))
  }, [])

  useEffect(() => {
    chat.current?.scrollTo({ top: chat.current.scrollHeight })
  }, [entries])

  // The music belongs to this page.
  useEffect(() => () => deck.stop(), [])

  // The conversation writes itself, then the command types itself. Only sending it is up to the visitor.
  // A link like /?song=low-tide puts that song into the box.
  useEffect(() => {
    const wanted = new URLSearchParams(window.location.search).get("song")
    const command = commandLine(`/play ${(tuneById(wanted) ?? TUNES[2]).title}`, language)
    if (calm()) {
      const now = window.setTimeout(() => {
        setLines(2)
        setValue((old) => old || command)
      }, 0)
      return () => window.clearTimeout(now)
    }
    const timers = [window.setTimeout(() => setLines(1), 700), window.setTimeout(() => setLines(2), 2300)]
    for (let i = 1; i <= command.length; i += 1) {
      timers.push(window.setTimeout(() => !touched.current && setValue(command.slice(0, i)), 3600 + i * 75))
    }
    return () => timers.forEach((timer) => window.clearTimeout(timer))
  }, [language])

  // After a while of listening the bot itself asks whether it may come along.
  useDemoClock({ playing, asked, heard, add, elapsed, current, setElapsed })

  // The record further down the page can change the song as well. Then the chat says so.
  const shown = useRef<Tune | null>(null)
  useEffect(() => {
    if (current && current !== shown.current) {
      setElapsed(0)
      add({ kind: "song", song: current })
    }
    shown.current = current
  }, [current, add])

  const start = (list: Tune[]) => {
    setNext(list.slice(1))
    void deck.play(list[0].id)
  }

  const run = useDemoCommands({ touched, setLines, language, current, next, add, start, paused, setNext, text })

  // One round of the tune, then it is the next one's turn.
  useEffect(() => {
    if (playing && current && next.length && deck.now() >= loopSeconds(current)) start(next)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- looked at twice a second, as the time moves on
  }, [elapsed])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    run(value)
    setValue("")
  }

  // The living room and the film send their commands through the chat, so that everybody sees them.
  const runRef = useRef(run)
  useEffect(() => {
    runRef.current = run
  })
  useEffect(() => {
    const listen = (event: Event) => runRef.current((event as CustomEvent<string>).detail)
    window.addEventListener("demo:run", listen)
    return () => window.removeEventListener("demo:run", listen)
  }, [])
  const controls = [
    paused
      ? { command: "/resume", label: text({ en: "Resume", de: "Weiter" }), Icon: Play }
      : { command: "/pause", label: text({ en: "Pause", de: "Pause" }), Icon: Pause },
    { command: "/skip", label: text({ en: "Skip", de: "Überspringen" }), Icon: SkipForward },
    { command: "/stop", label: text({ en: "Stop", de: "Stopp" }), Icon: Square },
  ]

  return (
    <div className={cn("overflow-hidden rounded-2xl border border-white/10 bg-[#1b1b20] text-left shadow-2xl shadow-black/70", className)}>
      <div className="grid sm:grid-cols-[190px_minmax(0,1fr)]">
        <DemoServer playing={playing} current={current} />

        <div className="flex min-w-0 flex-col">
          <DemoChat chat={chat} lines={lines} entries={entries} current={current} playing={playing} elapsed={elapsed} controls={controls} run={run} />

          <DemoInput run={run} failed={failed} submit={submit} value={value} touched={touched} setValue={setValue} />
        </div>
      </div>
    </div>
  )
}
