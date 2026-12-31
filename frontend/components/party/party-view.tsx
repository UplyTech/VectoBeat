"use client"

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react"
import Link from "next/link"
import { Maximize, Minimize, QrCode, X } from "lucide-react"
import { useParty, type Line, type PartySource } from "./use-party"
import { Notice, PlainPage } from "@/components/members/plain-page"
import { useSession } from "@/components/members/use-session"
import { Cover } from "@/components/panel/cover"
import { useCoverColours } from "@/components/panel/cover-colour"
import { Ground } from "@/components/panel/ground"
import { keyOf, type Track } from "@/components/panel/use-music"
import { Skull } from "@/components/site/skull"
import { Waiting } from "@/components/trouble/waiting"
import { useWakeLock } from "@/lib/hooks/useWakeLock"
import { linkQr } from "@/lib/qr"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const BUTTONS_STAY = 3500
/** Reading starts a little before singing. */
const AHEAD = 400
/** Where each lamp hangs, how far it swings and how long it takes. Slow enough that nobody notices the turn. */
const LAMPS = [
  { left: "10%", from: -16, to: 9, seconds: 17 },
  { left: "36%", from: 12, to: -11, seconds: 23 },
  { left: "66%", from: -10, to: 14, seconds: 19 },
  { left: "92%", from: 15, to: -10, seconds: 26 },
]

/** The whole screen for the evening: cover, lyrics, calm light, and a code for requests from the sofa. */
export function PartyView({ guildId, source }: { guildId: string; source: PartySource }) {
  const text = useText()
  const session = useSession()
  const signedIn = typeof session === "object" && session !== null
  const party = useParty(guildId, source, signedIn)
  const { song, problem, ready } = party
  const back = source === "panel" ? `/control-panel?guild=${guildId}&view=player` : `/s/${guildId}`
  const here = source === "panel" ? `/control-panel/party?guild=${guildId}` : `/s/${guildId}/party`

  if (session === "loading" || (signedIn && !ready && !problem)) return <Waiting label={text({ en: "The party is being set up", de: "Die Party wird aufgebaut" })} className="min-h-dvh" />
  if (!signedIn || problem === "unauthorized" || problem === "not_a_member" || problem === "members_off" || (problem && !ready && problem !== "bot_unreachable")) {
    const closed = problem === "members_off"
    return (
      <PlainPage>
        <Notice
          title={closed ? text({ en: "This page is off", de: "Diese Seite ist aus" }) : signedIn ? text({ en: "No way in", de: "Hier kommst du nicht rein" }) : text({ en: "Sign in first", de: "Erst anmelden" })}
          action={closed ? undefined : <Link href={`/login?next=${encodeURIComponent(here)}`} className="btn btn-lg btn-flow">{text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}</Link>}
        >
          {closed
            ? text({ en: "Whoever runs the server can switch it on in the Control Panel, under Rights and DJs.", de: "Wer den Server betreibt, kann sie im Control Panel unter „Rechte und DJs“ einschalten." })
            : text({ en: "The party view belongs to people who are on this Discord server.", de: "Die Partyansicht ist für Leute, die auf diesem Discord-Server sind." })}
        </Notice>
      </PlainPage>
    )
  }
  return <Stage guildId={guildId} back={back} party={party} song={song} />
}

function Stage({ guildId, back, party, song }: { guildId: string; back: string; party: ReturnType<typeof useParty>; song: Track | null }) {
  const text = useText()
  const cover = useCoverColours(song)
  const lights = party.light ? [party.light] : cover.all.length ? cover.all : [cover.main]
  const awake = useWakeLock(true)
  const [buttons, setButtons] = useState(true)
  const [showCode, setShowCode] = useState(true)
  const code = useMemo(() => (typeof window === "undefined" || !party.guests || party.guests === "none" ? null : linkQr(`${window.location.origin}/s/${guildId}`)), [guildId, party.guests])
  const asleep = Boolean(party.problem)

  useEffect(() => {
    let timer = 0
    const show = () => {
      setButtons(true)
      window.clearTimeout(timer)
      timer = window.setTimeout(() => setButtons(false), BUTTONS_STAY)
    }
    show()
    const events = ["pointermove", "pointerdown", "keydown", "focusin"]
    for (const name of events) window.addEventListener(name, show)
    return () => {
      window.clearTimeout(timer)
      for (const name of events) window.removeEventListener(name, show)
    }
  }, [])

  const change = useChange(song)
  return (
    <main className={cn("fixed inset-0 isolate overflow-hidden bg-[#0d0813] text-white", !buttons && "cursor-none")}>
      <h1 className="sr-only">{text({ en: "Party view", de: "Partyansicht" })}</h1>
      <Ground colour={party.light ?? cover.main} share={26} />
      <div aria-hidden className={cn("absolute inset-0 transition-opacity duration-[2000ms]", !song || party.paused || asleep ? "opacity-25" : "opacity-100")}>
        {LAMPS.map((lamp, i) => (
          <span
            key={lamp.left}
            className="party-lamp absolute -top-[6vmax] h-[125vmax] w-[46vmax] -ml-[23vmax] transition-colors duration-[2500ms]"
            style={{ left: lamp.left, backgroundColor: lights[i % lights.length], "--from": `${lamp.from}deg`, "--to": `${lamp.to}deg`, animationDuration: `${lamp.seconds}s`, animationDelay: `${-lamp.seconds * 0.4 * i}s` } as CSSProperties}
          />
        ))}
      </div>

      {song ? (
        <div className="relative grid h-full grid-rows-[auto_minmax(0,1fr)] gap-[3vmin] p-[5vmin] pb-[8vmin] landscape:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] landscape:grid-rows-1 landscape:gap-[5vw]">
          <div className="flex min-w-0 flex-col justify-center landscape:h-full">
            <div className="relative aspect-square w-[min(58vw,34dvh)] landscape:w-[min(33vw,56dvh)]">
              {change.old && <Sleeve key={`old-${keyOf(change.old)}`} song={change.old} turning={false} className="disc-out" />}
              <Sleeve key={keyOf(song)} song={song} turning={!party.paused && !asleep} className={change.old ? "disc-in" : undefined} />
            </div>
            <p className="font-display mt-[3.5vmin] line-clamp-3 text-balance text-[clamp(1.6rem,4.6vmin+0.6vw,5.5rem)] font-extrabold leading-[1.02] [overflow-wrap:anywhere]">{song.title}</p>
            <p className="mt-[1.2vmin] truncate text-[clamp(1.05rem,2.4vmin+0.3vw,2.6rem)] text-white/80">{song.author}</p>
          </div>
          <div className="flex min-h-0 min-w-0 flex-col justify-between gap-[3vmin]">
            {party.lines.length ? <Lyrics lines={party.lines} position={party.position} /> : <UpNext next={party.next} />}
            <div className="flex items-end justify-between gap-[3vmin]">
              <p className="min-w-0 text-[clamp(.95rem,2vmin+0.2vw,2rem)] leading-snug text-white/75">
                {party.lines.length > 0 && party.next[0] && <>{text({ en: "Up next", de: "Als Nächstes" })}<span className="line-clamp-2 font-semibold text-white">{party.next[0].title}</span></>}
              </p>
              {code && showCode && <Code src={code} takePart={party.guests === "take_part"} />}
            </div>
          </div>
        </div>
      ) : (
        <div className="relative flex h-full flex-col items-center justify-center gap-[3vmin] p-[5vmin] text-center">
          <Skull mood="sleep" className="w-[min(46vw,38dvh)]" />
          <p className="font-display text-[clamp(2rem,7vmin,7rem)] font-extrabold leading-none">{text({ en: "It is quiet.", de: "Gerade ist Ruhe." })}</p>
          {code && showCode && <Code src={code} takePart={party.guests === "take_part"} />}
        </div>
      )}

      {song && (
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[1.1vmin] min-h-1.5 bg-white/15">
          <div className="h-full origin-left bg-white/85" style={{ transform: `scaleX(${song.duration ? Math.min(1, party.position / song.duration) : 0})` }} />
        </div>
      )}
      <p role="status" className="sr-only">{song && `${song.title}, ${song.author}`}</p>
      <Buttons visible={buttons} back={back} code={code ? { on: showCode, toggle: () => setShowCode(!showCode) } : null}>
        {asleep
          ? text({ en: "The bot is not answering. We keep asking.", de: "Der Bot antwortet gerade nicht. Wir fragen weiter nach." })
          : !awake
            ? text({ en: "This device may switch its screen off. Turn that off in its settings for tonight.", de: "Dieses Gerät schaltet den Bildschirm vielleicht ab. Stell das für heute Abend in den Einstellungen aus." })
            : party.guests === "none"
              ? text({ en: "Guests cannot request anything yet. Switch on the page for members under Rights and DJs.", de: "Gäste können noch nichts wünschen. Schalte unter „Rechte und DJs“ die Seite für Mitglieder ein." })
              : null}
      </Buttons>
    </main>
  )
}

/** The song before this one, for as long as it is flying away. */
function useChange(song: Track | null) {
  const [now, setNow] = useState(song)
  const [old, setOld] = useState<Track | null>(null)
  if (keyOf(now) !== keyOf(song)) {
    setOld(song ? now : null)
    setNow(song)
  }
  useEffect(() => {
    if (!old) return
    const timer = window.setTimeout(() => setOld(null), 900)
    return () => window.clearTimeout(timer)
  }, [old])
  return { old }
}

/** The cover as a sleeve, with the record looking out of it. */
function Sleeve({ song, turning, className }: { song: Track; turning: boolean; className?: string }) {
  return (
    <div className={cn("absolute inset-0", className)}>
      <div className="absolute inset-y-[2%] left-[34%] aspect-square">
        <div className="record-spin size-full" style={{ animationPlayState: turning ? "running" : "paused" }}>
          {/* eslint-disable-next-line @next/next/no-img-element -- fills the space, whatever the screen is */}
          <img src="/3d/record-04.webp" alt="" className="size-full object-contain" />
        </div>
      </div>
      <Cover title={song.title} url={song.artworkUrl} className="absolute inset-0 size-full rounded-[1.2vmin] shadow-[0_2vmin_6vmin_rgb(0_0_0/.55)]" />
    </div>
  )
}

function Lyrics({ lines, position }: { lines: Line[]; position: number }) {
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLOListElement>(null)
  const line = lines.findLastIndex((entry) => entry.at <= position + AHEAD)
  useLayoutEffect(() => {
    const place = () => {
      const element = list.current?.children[Math.max(0, line)] as HTMLElement | undefined
      if (!box.current || !list.current || !element) return
      list.current.style.transform = `translateY(${box.current.clientHeight * 0.36 - element.offsetTop - element.clientHeight / 2}px)`
    }
    place()
    window.addEventListener("resize", place)
    return () => window.removeEventListener("resize", place)
  }, [line, lines])
  return (
    <div ref={box} className="min-h-0 flex-1 overflow-hidden [mask-image:linear-gradient(transparent,#000_16%,#000_80%,transparent)]">
      <ol ref={list} className="relative transition-transform duration-700 ease-out">
        {lines.map((entry, i) => (
          <li key={`${entry.at}-${i}`} aria-current={i === line ? "true" : undefined} className={cn("origin-left text-balance py-[1.1vmin] text-[clamp(1.35rem,4.4vmin+0.4vw,4.6rem)] font-bold leading-tight transition-opacity duration-500", i === line ? "opacity-100" : i < line ? "opacity-35" : "opacity-60")}>
            {entry.text}
          </li>
        ))}
      </ol>
    </div>
  )
}

/** Without lyrics there is room for what comes next. */
function UpNext({ next }: { next: Track[] }) {
  const text = useText()
  return (
    <div className="min-h-0 flex-1 overflow-hidden landscape:pt-[8vmin]">
      <h2 className="text-[clamp(1.4rem,4vmin,3.6rem)] font-extrabold">{next.length ? text({ en: "Up next", de: "Als Nächstes" }) : text({ en: "After that it gets quiet", de: "Danach wird es still" })}</h2>
      <ol className="mt-[2.5vmin] space-y-[2vmin]">
        {next.slice(0, 5).map((track, i) => (
          <li key={`${keyOf(track)}-${i}`} className="flex items-center gap-[2vmin]">
            <Cover title={track.title} url={track.artworkUrl} className="size-[clamp(2.75rem,7vmin,6rem)]" />
            <span className="min-w-0">
              <span className="block truncate text-[clamp(1.1rem,2.8vmin,2.6rem)] font-semibold">{track.title}</span>
              <span className="block truncate text-[clamp(.95rem,2vmin,1.8rem)] text-white/75">{track.author}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Code({ src, takePart }: { src: string; takePart: boolean }) {
  const text = useText()
  const words = takePart ? text({ en: "Request a song", de: "Wünsch dir ein Lied" }) : text({ en: "See the queue", de: "Warteschlange ansehen" })
  return (
    <figure className="flex shrink-0 items-center gap-[1.6vmin]">
      <figcaption className="max-w-[9ch] text-right text-[clamp(1rem,2.3vmin,2.2rem)] font-bold leading-tight">{words}</figcaption>
      {/* eslint-disable-next-line @next/next/no-img-element -- drawn in the browser */}
      <img src={src} alt={text({ en: "QR code to the page of this server", de: "QR-Code zur Seite dieses Servers" })} className="size-[clamp(6.5rem,21vmin,17rem)] rounded-[1.2vmin] [image-rendering:pixelated]" />
    </figure>
  )
}

function Buttons({ visible, back, code, children }: { visible: boolean; back: string; code: { on: boolean; toggle: () => void } | null; children: React.ReactNode }) {
  const text = useText()
  const [full, setFull] = useState(false)
  const [able, setAble] = useState(false)
  useEffect(() => {
    setAble(document.fullscreenEnabled)
    const changed = () => setFull(Boolean(document.fullscreenElement))
    document.addEventListener("fullscreenchange", changed)
    return () => document.removeEventListener("fullscreenchange", changed)
  }, [])
  const toggle = () => void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => undefined)
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === "f" && !event.ctrlKey && !event.metaKey && !event.altKey && document.fullscreenEnabled) toggle()
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [])
  const button = "flex min-h-12 items-center gap-2.5 rounded-lg bg-black/70 px-4 font-semibold text-white hover:bg-white hover:text-black"
  return (
    <div className={cn("absolute inset-x-[3vmin] top-[max(3vmin,env(safe-area-inset-top))] flex flex-wrap items-start justify-end gap-2.5 transition-opacity duration-300", visible ? "opacity-100" : "pointer-events-none opacity-0 focus-within:pointer-events-auto focus-within:opacity-100")}>
      {children && <p role="status" className="mr-auto max-w-[46ch] rounded-lg bg-black/70 px-4 py-3">{children}</p>}
      {code && (
        <button type="button" aria-pressed={code.on} onClick={code.toggle} className={button}>
          <QrCode aria-hidden size={20} /> <span className="max-sm:sr-only">{code.on ? text({ en: "Hide the code", de: "Code ausblenden" }) : text({ en: "Show the code", de: "Code einblenden" })}</span>
        </button>
      )}
      {able && (
        <button type="button" onClick={toggle} className={button}>
          {full ? <Minimize aria-hidden size={20} /> : <Maximize aria-hidden size={20} />} <span className="max-sm:sr-only">{full ? text({ en: "Leave full screen", de: "Vollbild beenden" }) : text({ en: "Full screen", de: "Vollbild" })}</span>
        </button>
      )}
      <Link href={back} className={button}>
        <X aria-hidden size={20} /> <span className="max-sm:sr-only">{text({ en: "Close", de: "Schließen" })}</span>
      </Link>
    </div>
  )
}
