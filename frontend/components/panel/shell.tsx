"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import { ChevronsLeft, ChevronsRight, Disc3, Ellipsis, Keyboard, LayoutDashboard, ListMusic, LogOut, Menu, Search, Settings, SlidersHorizontal, X, type LucideIcon } from "lucide-react"
import { MenuEditor } from "./menu-editor"
import { EMPTY_MENU, arrangeMenu, menuKey, parseMenu, type MenuPrefs } from "./menu-order"
import { MiniPlayer } from "./mini-player"
import { useRoom } from "./room-context"
import { LanguageSwitch } from "@/components/site/language-switch"
import { T } from "@/components/site/t"
import { useDialogFocus } from "@/lib/hooks/useDialogFocus"
import { useText, useTr } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

export type PanelItem = { id: string; label: string; Icon: LucideIcon; locked?: boolean; badge?: ReactNode }
export type PanelGroup = { label: string; items: PanelItem[] }
type User = { name?: string | null; avatarUrl?: string | null }

const COLLAPSED_KEY = "panel_sidebar_collapsed"
/** Pages in reach of the thumb. Everything else is behind "More". */
const BAR = [
  { id: "start", label: { en: "Overview", de: "Übersicht" }, Icon: LayoutDashboard },
  { id: "player", label: { en: "Player", de: "Player" }, Icon: Disc3 },
  { id: "playlists", label: { en: "Playlists", de: "Playlists" }, Icon: ListMusic },
]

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
  const [collapsed, setCollapsed] = useState(false)
  const [open, setOpen] = useState(false)
  const room = useRoom()
  const userId = room?.userId
  const [prefs, setPrefs] = useState<MenuPrefs>(EMPTY_MENU)
  const [editing, setEditing] = useState(false)
  const dock = useRef<HTMLDivElement>(null)
  const dialog = useDialogFocus<HTMLDivElement>(open, () => setOpen(false), { closeWhen: "(min-width: 1024px)" })
  const current = groups.flatMap((group) => group.items).find((item) => item.id === active)

  useEffect(() => {
    try {
      setCollapsed(window.localStorage.getItem(COLLAPSED_KEY) === "1")
    } catch {
      // private mode: the sidebar starts open
    }
  }, [])
  useEffect(() => {
    if (!userId) return
    try {
      setPrefs(parseMenu(window.localStorage.getItem(menuKey(userId))))
    } catch {
      // private mode: the menu stays as it comes
    }
  }, [userId])
  const savePrefs = (next: MenuPrefs) => {
    setPrefs(next)
    try {
      if (userId) window.localStorage.setItem(menuKey(userId), JSON.stringify(next))
    } catch {
      // private mode: only for this visit
    }
  }
  // Notes and small windows stay above the bar at the bottom, and so does whatever has the focus.
  useEffect(() => {
    const element = dock.current
    if (!element) return
    const root = document.documentElement
    const measure = () => {
      root.style.setProperty("--panel-dock", `${element.offsetHeight}px`)
      root.style.scrollPaddingBottom = `${element.offsetHeight + 16}px`
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => {
      observer.disconnect()
      root.style.removeProperty("--panel-dock")
      root.style.scrollPaddingBottom = ""
    }
  }, [room])
  useEffect(() => {
    document.documentElement.style.overflow = open ? "hidden" : ""
    return () => {
      document.documentElement.style.overflow = ""
    }
  }, [open])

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
        <button type="button" onClick={() => { setOpen(false); setEditing(true) }} title={small ? text({ en: "Arrange the menu", de: "Menü anpassen" }) : undefined} className={cn(row(small), "text-foreground/60 hover:bg-foreground/6 hover:text-foreground")}>
          <SlidersHorizontal size={18} className="shrink-0" />
          <span className={cn(small && "sr-only")}>{text({ en: "Arrange the menu", de: "Menü anpassen" })}</span>
        </button>
      )}
    </nav>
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
    <div className={cn("border-t border-border p-3", small && "flex flex-col items-center")}>
      <div className={cn("flex items-center gap-2.5 px-2 py-1.5", small && "px-0")}>
        <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary font-bold text-white">
          {/* eslint-disable-next-line @next/next/no-img-element -- Discord avatar */}
          {user?.avatarUrl ? <img src={user.avatarUrl} alt="" className="size-full object-cover" /> : (user?.name ?? "?")[0]?.toUpperCase()}
        </span>
        {!small && <span className="min-w-0 flex-1 truncate font-semibold">{user?.name}</span>}
      </div>
      <div className={cn("mt-1 flex", small ? "flex-col" : "items-center")}>
        {(links ?? [{ href: "/account", label: text({ en: "Account", de: "Konto" }), Icon: Settings }]).map(({ href, label, Icon }) => (
          <Link key={href} href={href} title={label} aria-label={label} className="flex size-10 items-center justify-center rounded-lg text-foreground/65 hover:bg-foreground/6 hover:text-foreground">
            <Icon size={19} />
          </Link>
        ))}
        {room && (
          <button type="button" onClick={room.openKeys} title={text({ en: "Keyboard", de: "Tastatur" })} aria-label={text({ en: "Keyboard", de: "Tastatur" })} className="hidden size-10 items-center justify-center rounded-lg text-foreground/65 hover:bg-foreground/6 hover:text-foreground lg:flex">
            <Keyboard size={19} />
          </button>
        )}
        {onLogout && (
          <button type="button" onClick={onLogout} title={text({ en: "Sign out", de: "Abmelden" })} aria-label={text({ en: "Sign out", de: "Abmelden" })} className="flex size-10 items-center justify-center rounded-lg text-foreground/65 hover:bg-red-500/10 hover:text-red-400">
            <LogOut size={19} />
          </button>
        )}
        {!small && <LanguageSwitch className="ml-auto" />}
      </div>
    </div>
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
      {editing && <MenuEditor groups={groups} prefs={prefs} onChange={savePrefs} onClose={() => setEditing(false)} />}
    </div>
  )
}
