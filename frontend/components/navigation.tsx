"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ChevronDown, LayoutDashboard, LogOut, Menu, Settings, ShieldCheck, X } from "lucide-react"
import { RoleBadge } from "./role-badge"
import { LanguageSwitch } from "./site/language-switch"
import { SmartLink } from "./site/smart-link"
import { buildDiscordLoginUrl } from "@/lib/config"
import { useAuth } from "@/lib/hooks/useAuth"
import { LINKS, MENUS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

const Avatar = ({ url, name }: { url?: string | null; name?: string | null }) => (
  <span className="flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-secondary text-sm font-bold text-white">
    {url ? <Image src={url} alt="" width={32} height={32} className="size-full object-cover" unoptimized /> : (name ?? "?").slice(0, 1).toUpperCase()}
  </span>
)

export default function Navigation() {
  const text = useText()
  const pathname = usePathname()
  const { isLoggedIn, user, handleLogout } = useAuth()
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const bar = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setOpenMenu(null)
    setMobileOpen(false)
  }, [pathname])

  useEffect(() => {
    const close = (event: PointerEvent) => {
      if (!bar.current?.contains(event.target as Node)) setOpenMenu(null)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setOpenMenu(null)
      setMobileOpen(false)
    }
    document.addEventListener("pointerdown", close)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", close)
      document.removeEventListener("keydown", escape)
    }
  }, [])

  useEffect(() => {
    document.documentElement.style.overflow = mobileOpen ? "hidden" : ""
    return () => {
      document.documentElement.style.overflow = ""
    }
  }, [mobileOpen])

  const name = user?.displayName || user?.username
  const staff = user?.role === "admin" || user?.role === "operator"
  const accountLinks = [
    { href: "/control-panel", label: "Control Panel", Icon: LayoutDashboard },
    { href: "/account", label: text(LINKS.account.label), Icon: Settings },
    ...(staff ? [{ href: "/control-panel/admin", label: "Admin", Icon: ShieldCheck }] : []),
  ]

  return (
    <nav aria-label={text({ en: "Main", de: "Hauptmenü" })} className="fixed inset-x-0 top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-lg">
      <div ref={bar} className="wrap flex h-16 items-center gap-2">
        <Link href="/" className="mr-2 flex items-center gap-2.5 rounded-lg" aria-label="VectoBeat">
          <Image src="/logo.png" alt="" width={40} height={40} className="size-10" priority />
          <span className="font-display text-xl font-extrabold tracking-tight">VectoBeat</span>
        </Link>

        <div className="hidden flex-1 items-center gap-1 lg:flex">
          {MENUS.map((menu) => {
            const open = openMenu === menu.id
            const active = menu.links.some((link) => !link.external && pathname.startsWith(link.href))
            return (
              <div key={menu.id} className="relative">
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={`menu-${menu.id}`}
                  onClick={() => setOpenMenu(open ? null : menu.id)}
                  className={cn(
                    "flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-[15px] font-medium transition-colors hover:text-foreground",
                    open || active ? "text-foreground" : "text-foreground/75",
                  )}
                >
                  {text(menu.label)}
                  <ChevronDown size={16} className={cn("transition-transform", open && "rotate-180")} />
                </button>
                {open && (
                  <div
                    id={`menu-${menu.id}`}
                    className={cn(
                      "absolute left-0 top-12 grid gap-1 rounded-xl border border-border bg-popover p-2 shadow-2xl shadow-black/60",
                      menu.links.length > 6 ? "w-[600px] grid-cols-2" : "w-[330px]",
                    )}
                  >
                    {menu.links.map((link) => (
                      <SmartLink key={link.href} link={link} onClick={() => setOpenMenu(null)} className="group rounded-lg px-3 py-2.5 transition-colors hover:bg-foreground/6">
                        <span className="block text-[15px] font-semibold group-hover:text-primary">{text(link.label)}</span>
                        {link.hint && <span className="mt-0.5 block text-sm text-foreground/60">{text(link.hint)}</span>}
                      </SmartLink>
                    ))}
                  </div>
                )}
              </div>
            )
          })}
          <Link
            href="/pricing"
            className={cn("flex min-h-10 items-center rounded-lg px-3 text-[15px] font-medium transition-colors hover:text-foreground", pathname === "/pricing" ? "text-foreground" : "text-foreground/75")}
          >
            {text(LINKS.pricing.label)}
          </Link>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitch className="hidden lg:inline-flex" />
          {isLoggedIn && user ? (
            <div className="relative hidden lg:block">
              <button
                type="button"
                aria-expanded={openMenu === "account"}
                onClick={() => setOpenMenu(openMenu === "account" ? null : "account")}
                className="flex min-h-10 items-center gap-2.5 rounded-lg px-2 text-[15px] font-semibold transition-colors hover:bg-foreground/6"
              >
                <Avatar url={user.avatarUrl} name={name} />
                <span className="max-w-[12ch] truncate">{name}</span>
                <ChevronDown size={16} />
              </button>
              {openMenu === "account" && (
                <div className="absolute right-0 top-12 w-64 rounded-xl border border-border bg-popover p-2 shadow-2xl shadow-black/60">
                  <div className="flex items-center justify-between gap-2 px-3 py-2">
                    <span className="truncate text-sm text-foreground/60">{user.email || user.username}</span>
                    <RoleBadge role={user.role} />
                  </div>
                  {accountLinks.map(({ href, label, Icon }) => (
                    <Link key={href} href={href} className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-[15px] font-medium hover:bg-foreground/6 hover:text-primary">
                      <Icon size={18} /> {label}
                    </Link>
                  ))}
                  <button type="button" onClick={() => void handleLogout()} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[15px] font-medium text-red-400 hover:bg-red-500/10">
                    <LogOut size={18} /> {text({ en: "Sign out", de: "Abmelden" })}
                  </button>
                </div>
              )}
            </div>
          ) : (
            <a href={buildDiscordLoginUrl("/control-panel")} className="btn btn-quiet hidden lg:inline-flex">
              {text({ en: "Sign in", de: "Anmelden" })}
            </a>
          )}
          <SmartLink link={LINKS.invite} className="btn btn-flow max-sm:hidden" />
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-label={mobileOpen ? text({ en: "Close menu", de: "Menü schließen" }) : text({ en: "Open menu", de: "Menü öffnen" })}
            onClick={() => setMobileOpen(!mobileOpen)}
            className="flex size-11 items-center justify-center rounded-lg hover:bg-foreground/6 lg:hidden"
          >
            {mobileOpen ? <X size={26} /> : <Menu size={26} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="fixed inset-x-0 bottom-0 top-16 overflow-y-auto overscroll-contain bg-background lg:hidden">
          <div className="wrap flex min-h-full flex-col gap-8 py-8">
            <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
              {MENUS.map((menu) => (
                <div key={menu.id}>
                  <p className="mb-2 text-sm font-medium text-foreground/55">{text(menu.label)}</p>
                  <ul>
                    {menu.links.map((link) => (
                      <li key={link.href}>
                        <SmartLink link={link} onClick={() => setMobileOpen(false)} className="font-display flex min-h-11 items-center text-2xl font-bold hover:text-primary" />
                      </li>
                    ))}
                    {menu.id === "product" && (
                      <li>
                        <SmartLink link={LINKS.pricing} onClick={() => setMobileOpen(false)} className="font-display flex min-h-11 items-center text-2xl font-bold hover:text-primary" />
                      </li>
                    )}
                  </ul>
                </div>
              ))}
              {isLoggedIn && user && (
                <div>
                  <p className="mb-2 flex items-center gap-2 text-sm font-medium text-foreground/55">
                    <Avatar url={user.avatarUrl} name={name} /> {name}
                  </p>
                  {accountLinks.map(({ href, label }) => (
                    <Link key={href} href={href} onClick={() => setMobileOpen(false)} className="font-display flex min-h-11 items-center text-2xl font-bold hover:text-primary">
                      {label}
                    </Link>
                  ))}
                  <button type="button" onClick={() => void handleLogout()} className="font-display flex min-h-11 items-center text-2xl font-bold text-red-400">
                    {text({ en: "Sign out", de: "Abmelden" })}
                  </button>
                </div>
              )}
            </div>
            <div className="mt-auto grid gap-3">
              <LanguageSwitch className="justify-self-start" />
              <SmartLink link={LINKS.invite} className="btn btn-lg btn-flow" />
              {!isLoggedIn && (
                <a href={buildDiscordLoginUrl("/control-panel")} className="btn btn-lg btn-line">
                  {text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </nav>
  )
}
