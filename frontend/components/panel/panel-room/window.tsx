"use client"

/** Windows over the panel. */
import type { ReactNode } from "react"
import { X } from "lucide-react"
import { usePlayer } from "../player-context"
import { Choices } from "../popover"
import { useDialogFocus } from "@/lib/hooks/useDialogFocus"
import { useText } from "@/lib/ui-language"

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
export function ChannelQuestion() {
  const text = useText()
  const { state, answer } = usePlayer()
  return (
    <Window title={text({ en: "Where should the music play?", de: "Wo soll die Musik laufen?" })} onClose={() => answer(null)}>
      <p className="mb-2 text-foreground/70">{text({ en: "Nobody is in a voice channel right now. The bot goes ahead and waits there for you.", de: "Gerade ist niemand in einem Sprachkanal. Der Bot geht schon mal vor und wartet dort auf dich." })}</p>
      <Choices value={null} onPick={answer} options={(state?.channels ?? []).map((channel) => ({ value: channel.id, name: channel.name }))} />
    </Window>
  )
}

export function Keys({ onClose }: { onClose: () => void }) {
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
