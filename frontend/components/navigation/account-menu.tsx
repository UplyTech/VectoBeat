"use client"

/** Everything around the own account. */
import type { Dispatch, SetStateAction, FocusEvent } from "react"
import Link from "next/link"
import { ChevronDown, LogOut, type LucideIcon } from "lucide-react"
import { RoleBadge } from "../role-badge"
import { useText } from "@/lib/ui-language"
import { Avatar } from "./avatar"

export const AccountMenu = ({ closeOnLeave, openMenu, setOpenMenu, user, name, accountLinks, handleLogout }: {
  closeOnLeave: (event: FocusEvent<HTMLDivElement>) => void
  openMenu: string | null
  setOpenMenu: Dispatch<SetStateAction<string | null>>
  user: any
  name: any
  accountLinks: { href: string; label: string; Icon: LucideIcon }[]
  handleLogout: () => Promise<void>
}) => {
  const text = useText()

  return (
    <div data-menu className="relative hidden lg:block" onBlur={closeOnLeave}>
      <button
        type="button"
        aria-expanded={openMenu === "account"}
        aria-controls={openMenu === "account" ? "menu-account" : undefined}
        onClick={() => setOpenMenu(openMenu === "account" ? null : "account")}
        className="flex min-h-10 items-center gap-2.5 rounded-lg px-2 text-base font-semibold transition-colors hover:bg-foreground/6"
      >
        <Avatar url={user.avatarUrl} name={name} />
        <span className="max-w-[12ch] truncate">{name}</span>
        <ChevronDown size={16} />
      </button>
      {openMenu === "account" && (
        <div id="menu-account" className="absolute right-0 top-12 w-64 rounded-xl border border-border bg-popover p-2 shadow-2xl shadow-black/60">
          <div className="flex items-center justify-between gap-2 px-3 py-2">
            <span className="truncate text-sm text-foreground/60">{user.email || user.username}</span>
            <RoleBadge role={user.role} />
          </div>
          {accountLinks.map(({ href, label, Icon }) => (
            <Link key={href} href={href} className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-base font-medium hover:bg-foreground/6 hover:text-primary">
              <Icon size={18} /> {label}
            </Link>
          ))}
          <button type="button" onClick={() => void handleLogout()} className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-base font-medium text-red-400 hover:bg-red-500/10">
            <LogOut size={18} /> {text({ en: "Sign out", de: "Abmelden" })}
          </button>
        </div>
      )}
    </div>
  )
}
