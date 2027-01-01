"use client"

/** The menu on a phone. */
import type { Dispatch, SetStateAction } from "react"
import Link from "next/link"
import type { LucideIcon } from "lucide-react"
import { LanguageSwitch } from "../site/language-switch"
import { SmartLink } from "../site/smart-link"
import { buildDiscordLoginUrl } from "@/lib/config"
import { LINKS, MENUS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { Avatar } from "./avatar"

export const MobileMenu = ({ pathname, setMobileOpen, isLoggedIn, user, name, accountLinks, handleLogout }: {
  pathname: string
  setMobileOpen: Dispatch<SetStateAction<boolean>>
  isLoggedIn: boolean
  user: any
  name: any
  accountLinks: { href: string; label: string; Icon: LucideIcon }[]
  handleLogout: () => Promise<void>
}) => {
  const text = useText()

  return (
    <div id="menu-mobile" className="fixed inset-x-0 bottom-0 top-16 overflow-y-auto overscroll-contain bg-background lg:hidden">
      <div className="wrap flex min-h-full flex-col gap-8 py-8">
        <div className="grid gap-x-8 gap-y-8 sm:grid-cols-2">
          {MENUS.map((menu) => (
            <div key={menu.id}>
              <p id={`menu-mobile-${menu.id}`} className="mb-2 text-sm font-medium text-foreground/55">{text(menu.label)}</p>
              <ul aria-labelledby={`menu-mobile-${menu.id}`}>
                {menu.links.map((link) => (
                  <li key={link.href}>
                    <SmartLink link={link} aria-current={pathname === link.href ? "page" : undefined} onClick={() => setMobileOpen(false)} className="font-display flex min-h-11 items-center text-2xl font-bold hover:text-primary" />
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
  )
}
