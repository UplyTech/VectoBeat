"use client"

import type { ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { ChevronsLeft, ChevronsRight, Menu, Search, X, type LucideIcon } from "lucide-react"
import { MenuEditor } from "./menu-editor"
import { arrangeMenu } from "./menu-order"
import { T } from "@/components/site/t"
import { useText, useTr } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import { COLLAPSED_KEY, type PanelGroup, type User } from "./shell/types"
import { usePanelMenu } from "./shell/use-panel-menu"
import { useDock } from "./shell/use-dock"
import { PanelNav } from "./shell/panel-nav"
import { PanelFoot } from "./shell/panel-foot"
import { RoomFrame } from "./shell/room-frame"

export type { PanelItem, PanelGroup } from "./shell/types"

/** Frame of Control Panel, admin area and account: collapsible sidebar, full-width menu on phones. */
export function PanelShell({
  groups,
  active,
  onSelect,
  top,
  user,
  onLogout,
  links,
  children,
  contentId,
  place,
}: {
  groups: PanelGroup[]
  active: string
  onSelect: (id: string) => void
  /** Server switch or area name above the menu. Receives whether the sidebar is collapsed. */
  top?: (collapsed: boolean) => ReactNode
  user?: User | null
  onLogout?: () => void
  links?: Array<{ href: string; label: string; Icon: LucideIcon }>
  children: ReactNode
  contentId: string
  /** What the bar on phones says when the page already carries its own name as a heading, for example the server. */
  place?: string
}) {
  const text = useText()
  const tr = useTr()
  const { dock, room, open, setCollapsed, collapsed, setOpen, prefs, setEditing, current, dialog, editing, savePrefs } = usePanelMenu(groups, active)
  useDock({ dock, room, open })

  const toggle = () => {
    setCollapsed(!collapsed)
    try {
      window.localStorage.setItem(COLLAPSED_KEY, collapsed ? "0" : "1")
    } catch {
      // private mode: only for this visit
    }
  }
  const select = (id: string) => {
    onSelect(id)
    if (open) {
      // The phone menu closes, so the focus goes on to the page that was picked.
      setOpen(false)
      window.setTimeout(() => document.getElementById(contentId)?.focus({ preventScroll: true }))
    }
    window.scrollTo({ top: 0 })
  }

  const arranged = room ? arrangeMenu(groups, prefs, active) : { pinned: [], groups }
  const sections = [...(arranged.pinned.length ? [{ label: text({ en: "Pinned", de: "Angepinnt" }), items: arranged.pinned }] : []), ...arranged.groups]
  const row = (small: boolean) => cn("flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left lg:min-h-10 lg:gap-2.5 lg:px-2.5 text-base font-medium transition-colors", small && "justify-center px-0")

  const menu = (small: boolean) => (
    <PanelNav {...{ sections, small, active, select, row, room, setOpen, setEditing }} />
  )

  const search = (small: boolean) =>
    room && (
      <button type="button" onClick={() => { setOpen(false); room.openSearch() }} title={small ? text({ en: "Search", de: "Suchen" }) : undefined} className={cn("mt-2 flex min-h-11 w-full items-center gap-3 rounded-xl px-3.5 text-left text-foreground/65 transition-colors hover:text-foreground", small ? "justify-center px-0 hover:bg-foreground/6" : "bg-foreground/6 hover:bg-foreground/10")}>
        <Search size={18} className="shrink-0" />
        <span className={cn("flex-1", small && "sr-only")}>{text({ en: "Search", de: "Suchen" })}</span>
        {!small && <kbd className="hidden font-sans text-sm text-foreground/55 lg:inline">{text({ en: "Ctrl K", de: "Strg K" })}</kbd>}
      </button>
    )

  const foot = (small: boolean) => (
    <PanelFoot small={small} user={user} links={links} room={room} onLogout={onLogout} />
  )

  const brand = (small: boolean) => (
    <Link href="/" className="flex items-center gap-2.5" aria-label="VectoBeat">
      <Image src="/logo.png" alt="" width={38} height={38} className="size-[38px]" priority />
      {!small && <span className="font-display text-lg font-extrabold">VectoBeat</span>}
    </Link>
  )

  return (
    <div className="min-h-dvh lg:flex">
      <aside className={cn("sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border bg-[#10071e] transition-[width] duration-200 lg:flex", collapsed ? "w-[76px]" : "w-[272px]")}>
        <div className={cn("flex h-16 items-center justify-between px-4", collapsed && "justify-center px-0")}>
          {brand(collapsed)}
          {!collapsed && (
            <button type="button" onClick={toggle} aria-label={text({ en: "Collapse menu", de: "Menü einklappen" })} className="rounded-lg p-2 text-foreground/55 hover:bg-foreground/6 hover:text-foreground">
              <ChevronsLeft size={20} />
            </button>
          )}
        </div>
        {collapsed && (
          <button type="button" onClick={toggle} aria-label={text({ en: "Expand menu", de: "Menü ausklappen" })} className="mx-auto rounded-lg p-2 text-foreground/55 hover:bg-foreground/6 hover:text-foreground">
            <ChevronsRight size={20} />
          </button>
        )}
        {top && <div className="px-3 pt-1">{top(collapsed)}{search(collapsed)}</div>}
        {menu(collapsed)}
        {foot(collapsed)}
      </aside>

      <header className="sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-border bg-background/90 px-3 backdrop-blur-lg lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-expanded={open} aria-label={text({ en: "Open menu", de: "Menü öffnen" })} className="flex size-11 items-center justify-center rounded-lg hover:bg-foreground/6">
          <Menu size={24} />
        </button>
        <span className="min-w-0 flex-1 truncate text-lg font-semibold">
          {place ?? <T>{current?.label ?? "Control Panel"}</T>}
        </span>
        {brand(true)}
      </header>
      {open && (
        <div ref={dialog} tabIndex={-1} role="dialog" aria-modal="true" aria-label={text({ en: "Menu", de: "Menü" })} className="fixed outline-none inset-0 z-50 flex flex-col bg-[#10071e] lg:hidden">
          <div className="flex h-16 shrink-0 items-center justify-between px-4">
            {brand(false)}
            <button type="button" onClick={() => setOpen(false)} aria-label={text({ en: "Close menu", de: "Menü schließen" })} className="flex size-11 items-center justify-center rounded-lg hover:bg-foreground/6">
              <X size={24} />
            </button>
          </div>
          {top && <div className="px-4">{top(false)}{search(false)}</div>}
          {menu(false)}
          {foot(false)}
        </div>
      )}

      <RoomFrame {...{ room, contentId, children, dock, active, select, open, setOpen }} />
      {editing && <MenuEditor groups={groups} prefs={prefs} onChange={savePrefs} onClose={() => setEditing(false)} />}
    </div>
  )
}
