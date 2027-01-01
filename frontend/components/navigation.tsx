"use client"

import { useEffect, useRef, useState, type FocusEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { LayoutDashboard, Menu, Settings, ShieldCheck, X } from "lucide-react"
import { isTeamRole } from "@/lib/team/roles"
import { LanguageSwitch } from "./site/language-switch"
import { SmartLink } from "./site/smart-link"
import { buildDiscordLoginUrl } from "@/lib/config"
import { useAuth } from "@/lib/hooks/useAuth"
import { useDialogFocus } from "@/lib/hooks/useDialogFocus"
import { LINKS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { DesktopMenus } from "./navigation/desktop-menus"
import { AccountMenu } from "./navigation/account-menu"
import { MobileMenu } from "./navigation/mobile-menu"

export default function Navigation() {
  const text = useText()
  const pathname = usePathname() ?? "/"
  const { isLoggedIn, user, handleLogout } = useAuth()
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const bar = useRef<HTMLDivElement>(null)
  // On phones the menu covers the page, so Tab stays inside and Escape leads back to the menu button.
  const nav = useDialogFocus<HTMLElement>(mobileOpen, () => setMobileOpen(false), { moveFocus: false, closeWhen: "(min-width: 1024px)" })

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
      // Escape inside an open menu: back to the button that opened it.
      const group = document.activeElement?.closest("[data-menu]")
      if (group && !group.querySelector("button")?.matches(":focus")) group.querySelector<HTMLElement>("button[aria-expanded=true]")?.focus()
      setOpenMenu(null)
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

  // Tab past the last link: the menu closes behind you.
  const closeOnLeave = (event: FocusEvent<HTMLDivElement>) => {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setOpenMenu(null)
  }
  const name = user?.displayName || user?.username
  const staff = isTeamRole(user?.role)
  const accountLinks = [
    { href: "/control-panel", label: "Control Panel", Icon: LayoutDashboard },
    { href: "/account", label: text(LINKS.account.label), Icon: Settings },
    ...(staff ? [{ href: "/control-panel/admin", label: "Team", Icon: ShieldCheck }] : []),
  ]

  return (
    <nav ref={nav} data-site aria-label={text({ en: "Main", de: "Hauptmenü" })} className="fixed inset-x-0 top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-lg">
      <div ref={bar} className="wrap flex h-16 items-center gap-2">
        <Link href="/" className="mr-2 flex items-center gap-2.5 rounded-lg" aria-label="VectoBeat">
          <Image src="/logo.png" alt="" width={40} height={40} className="size-10" priority />
          <span className="font-display text-xl font-extrabold tracking-tight">VectoBeat</span>
        </Link>

        <DesktopMenus openMenu={openMenu} pathname={pathname} closeOnLeave={closeOnLeave} setOpenMenu={setOpenMenu} />

        <div className="ml-auto flex items-center gap-2">
          <LanguageSwitch className="hidden lg:inline-flex" />
          {isLoggedIn && user ? (
            <AccountMenu {...{ closeOnLeave, openMenu, setOpenMenu, user, name, accountLinks, handleLogout }} />
          ) : (
            <a href={buildDiscordLoginUrl("/control-panel")} className="btn btn-quiet hidden lg:inline-flex">
              {text({ en: "Sign in", de: "Anmelden" })}
            </a>
          )}
          <SmartLink link={LINKS.invite} className="btn btn-flow max-sm:hidden" />
          <button
            type="button"
            aria-expanded={mobileOpen}
            aria-controls={mobileOpen ? "menu-mobile" : undefined}
            aria-label={mobileOpen ? text({ en: "Close menu", de: "Menü schließen" }) : text({ en: "Open menu", de: "Menü öffnen" })}
            onClick={() => setMobileOpen(!mobileOpen)}
            className="flex size-11 items-center justify-center rounded-lg hover:bg-foreground/6 lg:hidden"
          >
            {mobileOpen ? <X size={26} /> : <Menu size={26} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <MobileMenu {...{ pathname, setMobileOpen, isLoggedIn, user, name, accountLinks, handleLogout }} />
      )}
    </nav>
  )
}
