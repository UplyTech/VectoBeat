"use client"

/** The list of pages. */
import type { Dispatch, SetStateAction } from "react"
import { SlidersHorizontal } from "lucide-react"
import type { Room } from "../room-context"
import { T } from "@/components/site/t"
import { useText, useTr } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import type { PanelItem } from "./types"

export const PanelNav = ({ sections, small, active, select, row, room, setOpen, setEditing }: {
  sections: { items: PanelItem[]; label: string }[]
  small: boolean
  active: string
  select: (id: string) => void
  row: (small: boolean) => string
  room: Room | null
  setOpen: Dispatch<SetStateAction<boolean>>
  setEditing: Dispatch<SetStateAction<boolean>>
}) => {
  const text = useText()
  const tr = useTr()

  return (
    <nav aria-label={text({ en: "Panel", de: "Panel" })} className="flex-1 space-y-4 overflow-y-auto px-3 py-4 [scrollbar-width:thin] lg:px-2.5">
      {sections.map((group) => (
        <div key={group.label} role="group" aria-label={tr(group.label)}>
          {small ? <span className="mx-3 mb-2 block border-t border-border" /> : <p className="mb-1 px-3 text-sm text-foreground/55"><T>{group.label}</T></p>}
          <ul className="space-y-0.5">
            {group.items.map(({ id, label, Icon, badge }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-current={id === active ? "page" : undefined}
                  title={small ? tr(label) : undefined}
                  onClick={() => select(id)}
                  className={cn(row(small), id === active ? "bg-primary/15 text-primary" : "text-foreground/75 hover:bg-foreground/6 hover:text-foreground")}
                >
                  <Icon size={20} className="shrink-0" />
                  <span className={cn("min-w-0 flex-1 truncate", small && "sr-only")}>
                    <T>{label}</T>
                  </span>
                  {!small && badge}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {room && (
        <button type="button" onClick={() => { setOpen(false); setEditing(true) } } title={small ? text({ en: "Arrange the menu", de: "Menü anpassen" }) : undefined} className={cn(row(small), "text-foreground/60 hover:bg-foreground/6 hover:text-foreground")}>
          <SlidersHorizontal size={18} className="shrink-0" />
          <span className={cn(small && "sr-only")}>{text({ en: "Arrange the menu", de: "Menü anpassen" })}</span>
        </button>
      )}
    </nav>
  )
}
