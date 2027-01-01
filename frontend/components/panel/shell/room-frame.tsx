"use client"

/** Page, player and bar of the room. */
import type { Dispatch, RefObject, SetStateAction, ReactNode } from "react"
import { Ellipsis } from "lucide-react"
import { MiniPlayer } from "../mini-player"
import type { Room } from "../room-context"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { BAR } from "./types"

export const RoomFrame = ({ room, contentId, children, dock, active, select, open, setOpen }: {
  room: Room | null
  contentId: string
  children: ReactNode
  dock: RefObject<HTMLDivElement | null>
  active: string
  select: (id: string) => void
  open: boolean
  setOpen: Dispatch<SetStateAction<boolean>>
}) => {
  const text = useText()

  return (
    <div className={cn("min-w-0 flex-1", room && "flex min-h-[calc(100dvh-4rem)] flex-col lg:min-h-dvh")}>
      <main id={contentId} tabIndex={-1} data-room className="min-w-0 flex-1">
        <div className="mx-auto w-full max-w-[1180px] px-4 py-7 sm:px-7 lg:px-10 lg:py-10">{children}</div>
      </main>
      {room && (
        <div ref={dock} className="sticky bottom-0 z-40">
          {active !== "player" && <MiniPlayer onOpen={() => select("player")} />}
          <nav aria-label={text({ en: "Quick menu", de: "Schnellmenü" })} className="grid grid-cols-4 border-t border-border bg-[#10071e] pb-[env(safe-area-inset-bottom)] lg:hidden">
            {BAR.map(({ id, label, Icon }) => (
              <button key={id} type="button" aria-current={id === active ? "page" : undefined} onClick={() => select(id)} className={cn("flex h-16 flex-col items-center justify-center gap-1 text-sm font-medium", id === active ? "text-primary" : "text-foreground/70")}>
                <Icon aria-hidden size={22} /> {text(label)}
              </button>
            ))}
            <button type="button" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)} className={cn("flex h-16 flex-col items-center justify-center gap-1 text-sm font-medium", BAR.some(({ id }) => id === active) ? "text-foreground/70" : "text-primary")}>
              <Ellipsis aria-hidden size={22} /> {text({ en: "More", de: "Mehr" })}
            </button>
          </nav>
        </div>
      )}
    </div>
  )
}
