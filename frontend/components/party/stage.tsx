"use client"

/** The song in the middle, with lamps and words. */
import { useEffect, useMemo, useState, type CSSProperties } from "react"
import { useParty } from "./use-party"
import { Cover } from "@/components/panel/cover"
import { useCoverColours } from "@/components/panel/cover-colour"
import { Ground } from "@/components/panel/ground"
import { keyOf, type Track } from "@/components/panel/use-music"
import { Skull } from "@/components/site/skull"
import { useWakeLock } from "@/lib/hooks/useWakeLock"
import { linkQr } from "@/lib/qr"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { BUTTONS_STAY, UpNext, Code, Buttons } from "./party-edge"
import { Lyrics } from "./lyrics"

/** Where each lamp hangs, how far it swings and how long it takes. Slow enough that nobody notices the turn. */
const LAMPS = [
  { left: "10%", from: -16, to: 9, seconds: 17 },
  { left: "36%", from: 12, to: -11, seconds: 23 },
  { left: "66%", from: -10, to: 14, seconds: 19 },
  { left: "92%", from: 15, to: -10, seconds: 26 },
]

export function Stage({ guildId, back, party, song }: { guildId: string; back: string; party: ReturnType<typeof useParty>; song: Track | null }) {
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
