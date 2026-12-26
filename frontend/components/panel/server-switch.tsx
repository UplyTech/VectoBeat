"use client"

import { ChevronsUpDown } from "lucide-react"
import { useText } from "@/lib/ui-language"
import { cn } from "@/lib/utils"

export type PanelServer = { id: string; name: string; icon?: string | null; /** null until it is known */ plan: string | null; hasBot: boolean; team?: boolean }

const TINTS = ["#ff8a1e", "#8f5bff", "#5ec8b8", "#ff5f7a", "#f3c13a", "#5aa2ff"]

export function ServerIcon({ server, className }: { server: Pick<PanelServer, "id" | "name" | "icon">; className?: string }) {
  if (server.icon) {
    // eslint-disable-next-line @next/next/no-img-element -- Discord server icon
    return <img src={server.icon} alt="" className={cn("size-10 shrink-0 rounded-xl object-cover", className)} />
  }
  const tint = TINTS[Number(server.id.slice(-3)) % TINTS.length]
  return (
    <span aria-hidden className={cn("font-display flex size-10 shrink-0 items-center justify-center rounded-xl text-lg font-extrabold text-black", className)} style={{ background: tint }}>
      {server.name.split(/\s+/).map((word) => word[0]).join("").slice(0, 2).toUpperCase()}
    </span>
  )
}

/** Shows the current server in the sidebar and leads back to the choice. */
export function ServerSwitch({ server, collapsed, onOpen }: { server: PanelServer; collapsed: boolean; onOpen: () => void }) {
  const text = useText()
  return (
    <button type="button" onClick={onOpen} title={server.name} aria-label={collapsed ? text({ en: `Server ${server.name}, change`, de: `Server ${server.name}, wechseln` }) : undefined} className={cn("relative flex w-full items-center gap-3 rounded-xl border border-border bg-card p-2.5 text-left transition-colors hover:border-primary", collapsed && "justify-center border-0 bg-transparent p-1")}>
      <ServerIcon server={server} />
      {!collapsed && (
        <>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{server.name}</span>
            {server.plan && <span className="block text-sm text-foreground/60">{server.plan}</span>}
            <span className="sr-only">{text({ en: "Change server", de: "Server wechseln" })}</span>
          </span>
          <ChevronsUpDown size={18} className="shrink-0 text-foreground/55" />
        </>
      )}
    </button>
  )
}
