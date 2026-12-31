"use client"

import { commandLine, englishLine } from "@/lib/command-names"
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import Image from "next/image"
import { Hash, Pause, Play, SkipForward, Square, Volume2 } from "lucide-react"
import { SmartLink } from "./smart-link"
import { LINKS } from "@/lib/site-links"
import { useText, useUiLanguage } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { deck } from "@/lib/sound/deck"
import { inLoop } from "@/lib/sound/spin"
import { loopSeconds, tuneById, TUNES, type Tune } from "@/lib/sound/tunes"
import { useDeck } from "@/lib/sound/use-deck"
import { calm } from "@/lib/motion"

const MEMBERS = [
  { name: "Mila", tint: "#ff8a1e" },
  { name: "Kaya", tint: "#a874ff" },
  { name: "Jonas", tint: "#5ec8b8" },
]

const CHAT = [
  { member: MEMBERS[1], colour: "#c9a7ff", words: { en: "everyone is here and it is dead quiet", de: "alle sind da und es ist totenstill" } },
  { member: MEMBERS[2], colour: "#7fe0d2", words: { en: "Mila, put something on", de: "Mila, mach mal was an" } },
]

type Entry =
  | { id: number; kind: "chat"; author: number; text: string }
  | { id: number; kind: "command"; text: string }
  | { id: number; kind: "reply"; text: string }
  | { id: number; kind: "song"; song: Tune }
  | { id: number; kind: "ask" }

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`

const Face = ({ member, className }: { member: (typeof MEMBERS)[number]; className?: string }) => (
  <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold text-black", className)} style={{ background: member.tint }}>
    {member.name[0]}
  </span>
)

const Bars = ({ active, tint }: { active: boolean; tint: string }) => (
  <span aria-hidden className="flex h-4 items-end gap-[3px]">
    {[0, 1, 2, 3].map((i) => (
      <span key={i} className={cn("w-[3px] rounded-sm", active && "level-bar")} style={{ height: active ? "100%" : "25%", background: tint, animationDuration: `${0.7 + i * 0.13}s` }} />
    ))}
  </span>
)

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
  useEffect(() => {
    if (!playing || asked.current || heard.current < 9) return
    asked.current = true
    add({ kind: "ask" })
  }, [playing, elapsed, add])

  useEffect(() => {
    if (!current || !playing) return
    const timer = window.setInterval(() => {
      heard.current += 0.5
      setElapsed(inLoop(deck.now(), loopSeconds(current)))
    }, 500)
    return () => window.clearInterval(timer)
  }, [current, playing])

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

  const run = (raw: string) => {
    touched.current = true
    setLines(2)
    // Understood in the language of the page and in English, shown as Discord shows it.
    const typed = raw.trim()
    if (!typed) return
    const input = englishLine(typed.startsWith("/") ? typed : `/${typed}`, language)
    const [name, ...rest] = input.replace(/^\//, "").split(/\s+/)
    const argument = rest.join(" ").toLowerCase()
    const queue = current ? [current, ...next] : []
    add({ kind: "command", text: commandLine(input, language) })
    switch (name.toLowerCase()) {
      case "play": {
        const song = TUNES.find((entry) => argument && `${entry.title} ${entry.style.en}`.toLowerCase().includes(argument)) ?? TUNES.find((entry) => !queue.includes(entry)) ?? TUNES[0]
        if (!queue.length) return start([song])
        if (paused && song === current) return deck.resume()
        if (!queue.includes(song)) setNext([...next, song])
        return add({ kind: "reply", text: text({ en: `Added to the queue: ${song.title}`, de: `In der Warteschlange: ${song.title}` }) })
      }
      case "pause":
        deck.pause()
        return add({ kind: "reply", text: text({ en: "Paused. Continue with /resume.", de: "Pausiert. Weiter geht es mit /resume." }) })
      case "resume":
        deck.resume()
        return add({ kind: "reply", text: text({ en: "And on it goes.", de: "Weiter geht's." }) })
      case "skip": {
        if (!current) break
        return start(next.length ? next : [TUNES[(TUNES.indexOf(current) + 1) % TUNES.length]])
      }
      case "volume": {
        const level = Math.min(200, Math.max(0, Number.parseInt(argument, 10) || 100))
        deck.setVolume(level / 200)
        return add({ kind: "reply", text: text({ en: `Volume: ${level}%`, de: `Lautstärke: ${level} %` }) })
      }
      case "stop":
        deck.stop()
        setNext([])
        return add({ kind: "reply", text: text({ en: "Stopped. The queue is empty.", de: "Gestoppt. Die Warteschlange ist leer." }) })
      case "queue":
        return add({ kind: "reply", text: queue.length ? queue.map((song, i) => `${i + 1}. ${song.title}`).join("   ") : text({ en: "The queue is empty. Try /play.", de: "Die Warteschlange ist leer. Versuch /play." }) })
    }
    add({ kind: "reply", text: text({ en: "In this demo: /play, /pause, /resume, /skip, /queue, /volume, /stop", de: "In dieser Demo: /play, /pause, /resume, /skip, /queue, /volume, /stop" }) })
  }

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
        <div className="border-b border-black/50 bg-[#141418] p-3 sm:border-b-0 sm:border-r">
          <p className="hidden items-center gap-2 rounded-md bg-white/8 px-2 py-1.5 text-base font-medium text-white sm:flex">
            <Hash size={18} className="text-white/50" /> {text({ en: "music", de: "musik" })}
          </p>
          <p className="flex items-center gap-2 px-2 py-1.5 text-base font-medium text-white/80 sm:mt-2">
            <Volume2 size={18} className="text-white/50" /> {text({ en: "Living room", de: "Wohnzimmer" })}
          </p>
          <ul className="flex gap-2 pl-2 sm:block sm:space-y-1 sm:pl-8">
            {MEMBERS.map((member) => (
              <li key={member.name} className="flex items-center gap-2 py-0.5 text-sm text-white/70">
                <Face member={member} className={cn("size-6 text-sm", playing && "ring-2 ring-emerald-400")} />
                <span className="max-sm:sr-only">{member.name}</span>
              </li>
            ))}
            {current && (
              <li className="flex items-center gap-2 py-0.5 text-sm text-white">
                <Image src="/logo.png" alt="" width={24} height={24} className={cn("size-6 rounded-full", playing && "ring-2 ring-emerald-400")} />
                <span>VectoBeat</span>
              </li>
            )}
          </ul>
        </div>

        <div className="flex min-w-0 flex-col">
          <div ref={chat} role="log" tabIndex={0} aria-label={text({ en: "Messages", de: "Nachrichten" })} className="flex h-[300px] flex-col gap-4 overflow-y-auto p-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary sm:h-[340px] [&>:first-child]:mt-auto">
            {CHAT.slice(0, lines).map((line) => (
              <div key={line.member.name} className="msg-in flex gap-3">
                <Face member={line.member} />
                <div className="min-w-0">
                  <p className="text-base font-semibold" style={{ color: line.colour }}>{line.member.name}</p>
                  <p className="text-base text-white/85">{text(line.words)}</p>
                </div>
              </div>
            ))}
            {lines < 2 && (
              <p className="flex items-center gap-2 text-sm text-white/60">
                <Bars active tint="#ffffff99" /> {text({ en: `${CHAT[lines].member.name} is typing …`, de: `${CHAT[lines].member.name} schreibt …` })}
              </p>
            )}
            {entries.map((entry) => {
              if (entry.kind === "command" || entry.kind === "chat") {
                return (
                  <p key={entry.id} className="flex flex-wrap items-center gap-x-1.5 text-sm text-white/60">
                    <Face member={MEMBERS[0]} className="mr-1 size-6 text-sm" />
                    <span className="font-semibold text-primary">Mila</span> {text({ en: "used", de: "nutzt" })} <span className="rounded bg-[#5865f2]/25 px-1.5 py-0.5 font-medium text-[#c5caff]">{entry.text}</span>
                  </p>
                )
              }
              if (entry.kind === "ask") {
                return (
                  <div key={entry.id} className="msg-in flex gap-3">
                    <Image src="/logo.png" alt="" width={36} height={36} className="size-9 shrink-0 rounded-full" />
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-white">
                        VectoBeat <span className="ml-1 rounded bg-[#5865f2] px-1 py-px align-middle text-sm font-bold">APP</span>
                      </p>
                      <p className="text-base text-white/85">{text({ en: "Shall I play this on your server too? It costs nothing.", de: "Soll ich das auch auf deinem Server spielen? Kostet nichts." })}</p>
                      <SmartLink link={LINKS.invite} className="btn btn-flow mt-2.5">{text({ en: "Yes, come along", de: "Ja, komm mit" })}</SmartLink>
                    </div>
                  </div>
                )
              }
              const live = entry.kind === "song" && entry.song === current && entry === entries.findLast((other) => other.kind === "song")
              return (
                <div key={entry.id} className="flex gap-3">
                  <Image src="/logo.png" alt="" width={36} height={36} className="size-9 shrink-0 rounded-full" />
                  <div className="min-w-0 flex-1">
                    <p className="text-base font-semibold text-white">
                      VectoBeat <span className="ml-1 rounded bg-[#5865f2] px-1 py-px align-middle text-sm font-bold">APP</span>
                    </p>
                    {entry.kind === "reply" ? (
                      <p className="text-base text-white/85">{entry.text}</p>
                    ) : (
                      <div className="mt-1.5 max-w-[430px] rounded-md border-l-4 bg-[#121215] p-3.5" style={{ borderColor: entry.song.tint }}>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-white">{entry.song.title}</p>
                            <p className="text-sm text-white/60">{text(entry.song.style)}</p>
                          </div>
                          <Bars active={live && playing} tint={entry.song.tint} />
                        </div>
                        {live && (
                          <>
                            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/12">
                              <div className="h-full rounded-full" style={{ width: `${(elapsed / loopSeconds(entry.song)) * 100}%`, background: entry.song.tint }} />
                            </div>
                            <p aria-hidden className="mt-1.5 flex justify-between text-sm tabular-nums text-white/65">
                              <span>{clock(elapsed)}</span>
                              <span>{clock(loopSeconds(entry.song))}</span>
                            </p>
                            <div className="mt-2.5 flex flex-wrap gap-2">
                              {controls.map(({ command, label, Icon }) => (
                                <button key={command === "/resume" || command === "/pause" ? "toggle" : command} type="button" onClick={() => run(command)} className="flex min-h-9 items-center gap-1.5 rounded-md bg-white/10 px-3 text-sm font-medium text-white hover:bg-white/18">
                                  <Icon size={15} /> {label}
                                </button>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )
            })}
          </div>

          <div className="space-y-2.5 border-t border-black/40 p-3">
            <div className="flex flex-wrap gap-2">
              {TUNES.map((song) => (
                <button key={song.id} type="button" onClick={() => run(`/play ${song.title}`)} className="rounded-md bg-white/7 px-2.5 py-1.5 text-sm text-white/80 transition-colors hover:bg-white/15 hover:text-white">
                  {text(song.style)}
                </button>
              ))}
            </div>
            {failed && <p role="alert" className="text-sm text-amber-300">{text({ en: "Somebody has pulled the cable: this browser does not play the sample. In Discord it works.", de: "Da hat wohl jemand das Kabel gezogen: Dieser Browser spielt die Probe nicht ab. In Discord klappt es." })}</p>}
            <form onSubmit={submit} className="flex gap-2">
              <input
                value={value}
                onFocus={() => {
                  touched.current = true
                }}
                onChange={(event) => setValue(event.target.value)}
                aria-label={text({ en: "Command", de: "Befehl" })}
                placeholder={commandLine("/play", language)}
                autoComplete="off"
                spellCheck={false}
                className="min-w-0 flex-1 rounded-lg bg-white/8 px-3.5 py-2.5 text-base text-white placeholder:text-white/65 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
              <button type="submit" className="btn bg-white text-black hover:bg-primary">
                <Play size={17} /> {text({ en: "Play", de: "Abspielen" })}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  )
}
