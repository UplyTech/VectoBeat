import type { ReactNode } from "react"
import { may, type TeamArea, type TeamRole } from "@/lib/team/roles"
import { teamSession } from "@/lib/team/session"
import { getText } from "@/lib/ui-language-server"

/** Server check of one page. The layout has turned away everybody else, so here it is only about the role. */
export async function AreaGate({ area, children }: { area: TeamArea; children: (_role: TeamRole) => ReactNode }) {
  const { session } = await teamSession()
  if (session && may(session.role, area)) return children(session.role)
  const text = await getText()
  return <p className="text-lg text-foreground/75">{text({ en: "Your role does not include this area. The owner can change that under People and servers.", de: "Dieser Bereich gehört nicht zu deiner Rolle. Der Besitzer kann das unter Nutzer und Server ändern." })}</p>
}
