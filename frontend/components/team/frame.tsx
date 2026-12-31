"use client"

import type { ReactNode } from "react"
import { usePathname, useRouter } from "next/navigation"
import { ArrowLeft, Settings } from "lucide-react"
import Link from "next/link"
import { PanelShell } from "@/components/panel/shell"
import { UndoProvider } from "@/components/panel/undo"
import { may, ROLE_NAMES } from "@/lib/team/roles"
import type { TeamSession } from "@/lib/team/session"
import { useText } from "@/lib/ui-language"
import { AREA_GROUPS, areaPath } from "./areas"

/** The Control Panel frame with the areas of the team in its sidebar. */
export function TeamFrame({ person, children }: { person: TeamSession; children: ReactNode }) {
  const text = useText()
  const router = useRouter()
  const path = usePathname()
  const groups = AREA_GROUPS.map((group) => ({ label: text(group.label), items: group.areas.filter((area) => may(person.role, area.id)).map(({ id, label, Icon }) => ({ id, label: text(label), Icon })) })).filter((group) => group.items.length)
  const active = groups.flatMap((group) => group.items).find((item) => item.id !== "today" && `${path}/`.startsWith(`${areaPath(item.id)}/`))?.id ?? "today"
  return (
    <UndoProvider>
      <PanelShell
        contentId="team-content"
        place={text({ en: "Team area", de: "Team-Bereich" })}
        groups={groups}
        active={active}
        onSelect={(id) => router.push(areaPath(id as Parameters<typeof areaPath>[0]))}
        user={{ name: person.name, avatarUrl: person.avatarUrl }}
        links={[{ href: "/account", label: text({ en: "Account", de: "Konto" }), Icon: Settings }]}
        top={(collapsed) => (
          <Link href="/control-panel" title={text({ en: "Back to your servers", de: "Zurück zu deinen Servern" })} className="flex min-h-14 items-center gap-3 rounded-xl bg-foreground/6 px-3.5 hover:bg-foreground/10">
            <ArrowLeft aria-hidden size={18} className="shrink-0 text-foreground/65" />
            <span className={collapsed ? "sr-only" : "min-w-0"}>
              <span className="block truncate font-semibold">{text({ en: "Your servers", de: "Deine Server" })}</span>
              <span className="block truncate text-sm text-foreground/60">{text({ en: "Your role: ", de: "Deine Rolle: " })}{text(ROLE_NAMES[person.role])}</span>
            </span>
          </Link>
        )}
      >
        {children}
      </PanelShell>
    </UndoProvider>
  )
}
