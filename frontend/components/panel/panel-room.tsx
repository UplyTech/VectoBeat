"use client"

import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react"
import type { Socket } from "socket.io-client"
import { X } from "lucide-react"
import { readableAccent } from "./accent"
import { FirstSong } from "./first-song"
import { Palette } from "./palette"
import { PlayerProvider, usePlayer } from "./player-context"
import { Choices } from "./popover"
import { RoomContext } from "./room-context"
import type { PanelServer } from "./server-switch"
import type { PanelGroup } from "./shell"
import { useTransport } from "./transport"
import { UndoProvider } from "./undo"
import { useDialogFocus } from "@/lib/hooks/useDialogFocus"
import { defaultServerFeatureSettings, type ServerFeatureSettings } from "@/lib/server-settings"
import { useText } from "@/lib/ui-language"

type Props = {
  server: PanelServer
  servers: PanelServer[]
  groups: PanelGroup[]
  userId: string
  socket: Socket | null
  /** From Starter on a server may choose its own colour. */
  accent: string | null
  /** Where the light in the player comes from. */
  light: ServerFeatureSettings["playerLight"]
  playlists: boolean
  active: string
  onSelect: (_view: string) => void
  onServer: (_id: string) => void
  children: ReactNode
}

/** Everything that all pages of one server share: player state, undo, search, keyboard and colour. */
export function PanelRoom(props: Props) {
  return (
    <div className="muted-scrollbar" style={accentStyle(props.accent)}>
      <UndoProvider>
        <PlayerProvider key={props.server.id} guildId={props.server.id} socket={props.socket}>
          <Inside {...props} />
        </PlayerProvider>
      </UndoProvider>
    </div>
  )
}

/** The main button keeps its gradient. Active items, sliders and the focus ring take the colour of the server. */
const accentStyle = (colour: string | null) => {
  const chosen = colour && colour.toLowerCase() !== defaultServerFeatureSettings.brandingAccentColor.toLowerCase() ? readableAccent(colour) : null
  if (!chosen) return undefined
  return { "--primary": chosen.accent, "--primary-foreground": chosen.ink, "--accent": chosen.accent, "--ring": chosen.accent, "--slider-from": chosen.accent, "--slider-to": chosen.accent } as CSSProperties
}

export const soundSeenKey = (guildId: string) => `panel_sound_seen_${guildId}`

const typesText = (element: Element | null) => Boolean(element?.closest('input, textarea, select, [contenteditable="true"]'))
const pressable = (element: Element | null) => Boolean(element?.closest('button, a, summary, [role="switch"], [tabindex="0"]'))

function Inside({ server, servers, groups, userId, playlists, accent, light, active, onSelect, onServer, children }: Props) {
  const [dialog, setDialog] = useState<"search" | "keys" | null>(null)
  const { song, toggle, skip } = useTransport()
  const { away, asking } = usePlayer()
  const close = useCallback(() => setDialog(null), [])

  useEffect(() => {
    if (active !== "sound") return
    try {
      window.localStorage.setItem(soundSeenKey(server.id), "1")
    } catch {
      // Storage blocked: the step on the overview stays open.
    }
  }, [active, server.id])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return
      if ((event.ctrlKey || event.metaKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setDialog((open) => (open === "search" ? null : "search"))
        return
      }
      const target = event.target as Element | null
      if (event.ctrlKey || event.metaKey || event.altKey || typesText(target) || document.querySelector('[aria-modal="true"]')) return
      if (event.key === "?") {
        event.preventDefault()
        setDialog("keys")
      } else if (event.key === "/") {
        event.preventDefault()
        setDialog("search")
      } else if (event.key === " " && !event.repeat && song && !away && !pressable(target)) {
        event.preventDefault()
        toggle()
      } else if (event.key === "ArrowRight" && event.shiftKey && !event.repeat && song && !away) {
        event.preventDefault()
        skip()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const room = useMemo(() => ({ userId, openSearch: () => setDialog("search"), openKeys: () => setDialog("keys"), light: light === "accent" ? (accent ?? defaultServerFeatureSettings.brandingAccentColor) : null }), [userId, light, accent])
  return (
    <RoomContext.Provider value={room}>
      {children}
      {dialog === "search" && <Palette groups={groups} servers={servers} playlists={playlists} onSelect={onSelect} onServer={onServer} onClose={close} />}
      {dialog === "keys" && <Keys onClose={close} />}
      {asking && <ChannelQuestion />}
      <FirstSong />
    </RoomContext.Provider>
  )
}

function Window({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const text = useText()
  const box = useDialogFocus<HTMLDivElement>(true, onClose)
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/70 sm:items-center sm:p-6" onPointerDown={(event) => event.target === event.currentTarget && onClose()}>
      <div ref={box} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="max-h-[85dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-border bg-[#141018] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none sm:rounded-2xl">
        <div className="mb-3 flex items-center justify-between gap-4">
          <h2 className="font-sans text-xl font-semibold tracking-normal">{title}</h2>
          <button type="button" onClick={onClose} aria-label={text({ en: "Close", de: "Schließen" })} className="-mr-2 flex size-11 items-center justify-center rounded-lg text-foreground/65 hover:bg-foreground/6 hover:text-foreground">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

/** Nobody is in a voice channel, so the bot cannot know where to go. */
function ChannelQuestion() {
  const text = useText()
  const { state, answer } = usePlayer()
  return (
    <Window title={text({ en: "Where should the music play?", de: "Wo soll die Musik laufen?" })} onClose={() => answer(null)}>
      <p className="mb-2 text-foreground/70">{text({ en: "Nobody is in a voice channel right now. The bot goes ahead and waits there for you.", de: "Gerade ist niemand in einem Sprachkanal. Der Bot geht schon mal vor und wartet dort auf dich." })}</p>
      <Choices value={null} onPick={answer} options={(state?.channels ?? []).map((channel) => ({ value: channel.id, name: channel.name }))} />
    </Window>
  )
}

function Keys({ onClose }: { onClose: () => void }) {
  const text = useText()
  const command = typeof navigator !== "undefined" && /Mac|iP/.test(navigator.platform) ? "⌘" : text({ en: "Ctrl", de: "Strg" })
  const rows: Array<[string[], string]> = [
    [[text({ en: "Space", de: "Leertaste" })], text({ en: "Pause and play", de: "Pause und weiter" })],
    [[text({ en: "Shift", de: "Umschalt" }), text({ en: "Right arrow", de: "Pfeil rechts" })], text({ en: "Next song", de: "Nächstes Lied" })],
    [[command, "K"], text({ en: "Search everything", de: "Alles durchsuchen" })],
    [["/"], text({ en: "Type a command, such as /play", de: "Befehl eintippen, zum Beispiel /play" })],
    [["?"], text({ en: "This list", de: "Diese Liste" })],
    [["Esc"], text({ en: "Close what is open", de: "Offenes schließen" })],
  ]
  return (
    <Window title={text({ en: "Keyboard", de: "Tastatur" })} onClose={onClose}>
      <dl>
        {rows.map(([keys, does]) => (
          <div key={does} className="flex items-center justify-between gap-4 border-b border-border/60 py-3 last:border-0">
            <dt className="order-2 flex shrink-0 gap-1.5">
              {keys.map((key) => (
                <kbd key={key} className="rounded-md border border-border bg-foreground/6 px-2 py-0.5 font-sans text-sm font-semibold">{key}</kbd>
              ))}
            </dt>
            <dd>{does}</dd>
          </div>
        ))}
      </dl>
    </Window>
  )
}
