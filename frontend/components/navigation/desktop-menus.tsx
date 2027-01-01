"use client"

/** The menus on a computer. */
import type { Dispatch, SetStateAction, FocusEvent } from "react"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import { SmartLink } from "../site/smart-link"
import { LINKS, MENUS } from "@/lib/site-links"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

export const DesktopMenus = ({ openMenu, pathname, closeOnLeave, setOpenMenu }: {
  openMenu: string | null
  pathname: string
  closeOnLeave: (event: FocusEvent<HTMLDivElement>) => void
  setOpenMenu: Dispatch<SetStateAction<string | null>>
}) => {
  const text = useText()

  return (
    <div className="hidden flex-1 items-center gap-1 lg:flex">
      {MENUS.map((menu) => {
        const open = openMenu === menu.id
        const active = menu.links.some((link) => !link.external && pathname.startsWith(link.href))
        return (
          <div key={menu.id} data-menu className="relative" onBlur={closeOnLeave}>
            <button
              type="button"
              aria-expanded={open}
              aria-controls={open ? `menu-${menu.id}` : undefined}
              onClick={() => setOpenMenu(open ? null : menu.id)}
              className={cn(
                "flex min-h-10 items-center gap-1.5 rounded-lg px-3 text-base font-medium transition-colors hover:text-foreground",
                open || active ? "text-foreground" : "text-foreground/75"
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
                  menu.links.length > 6 ? "w-[600px] grid-cols-2" : "w-[330px]"
                )}
              >
                {menu.links.map((link) => (
                  <SmartLink key={link.href} link={link} aria-current={pathname === link.href ? "page" : undefined} onClick={() => setOpenMenu(null)} className="group rounded-lg px-3 py-2.5 transition-colors hover:bg-foreground/6">
                    <span className="block text-base font-semibold group-hover:text-primary">{text(link.label)}</span>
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
        aria-current={pathname === "/pricing" ? "page" : undefined}
        className={cn("flex min-h-10 items-center rounded-lg px-3 text-base font-medium transition-colors hover:text-foreground", pathname === "/pricing" ? "text-foreground" : "text-foreground/75")}
      >
        {text(LINKS.pricing.label)}
      </Link>
    </div>
  )
}
