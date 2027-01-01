"use client"

/** The foot of the sidebar. */
import Link from "next/link"
import { Keyboard, LogOut, Settings, type LucideIcon } from "lucide-react"
import type { Room } from "../room-context"
import { LanguageSwitch } from "@/components/site/language-switch"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"
import type { User } from "./types"

export const PanelFoot = ({ small, user, links, room, onLogout }: {
  small: boolean
  user: User | null | undefined
  links: { href: string; label: string; Icon: LucideIcon }[] | undefined
  room: Room | null
  onLogout: (() => void) | undefined
}) => {
  const text = useText()

  return (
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
}
