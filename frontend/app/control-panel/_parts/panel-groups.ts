/** The menu of the panel. */
import {
  BarChart3,
  Cable,
  CalendarClock,
  CreditCard,
  Disc3,
  Headphones,
  History,
  KeyRound,
  LayoutDashboard,
  LifeBuoy,
  MessageCircleQuestion,
  ListMusic,
  PackageOpen,
  Palette,
  Puzzle,
  Copy,
  Share2,
  Terminal,
  Users,
  Webhook,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Globe,
} from "lucide-react"
import type { MembershipTier } from "@/lib/memberships"
import type { PanelServer } from "@/components/panel/server-switch"
import type { PanelGroup } from "@/components/panel/shell"
import { AREA_GROUPS } from "@/components/team/areas"
import { isTeamRole, may } from "@/lib/team/roles"
import type { Words } from "@/lib/i18n/translate"

export const panelGroups = ({ teamOnly, has, others, text, user }: {
  teamOnly: boolean
  has: (needed: MembershipTier) => boolean
  others: PanelServer[]
  text: <T>(value: Words<T>) => T
  user: any
}) => {
  const groups: PanelGroup[] = [
    {
      label: "Music",
      items: [
        { id: "start", label: "Overview", Icon: LayoutDashboard },
        { id: "player", label: "Player", Icon: Disc3 },
        { id: "playlists", label: "Playlists", Icon: ListMusic },
        { id: "history", label: "History", Icon: History },
        { id: "schedule", label: "Schedule", Icon: CalendarClock },
        { id: "commands", label: "Commands", Icon: Terminal },
      ],
    },
    { label: "People", items: [{ id: "stats", label: "Statistics", Icon: BarChart3 }, { id: "share", label: "Share", Icon: Share2 }, { id: "dj", label: "Rights and DJs", Icon: Headphones }, ...(teamOnly ? [] : [{ id: "team", label: "Team", Icon: Users }])] },
    ...(teamOnly
      ? []
      : [
          {
            label: "Settings",
            items: [
              { id: "sound", label: "Sound and queue", Icon: SlidersHorizontal },
              { id: "look", label: "Name and look", Icon: Palette },
              { id: "automation", label: "Automation", Icon: Sparkles },
              { id: "connections", label: "Connections", Icon: Cable },
              // Only where the plan has it: there is one music server, so it is nothing to advertise.
              ...(has("enterprise") ? [{ id: "region", label: "Music server", Icon: Globe }] : []),
              { id: "plugins", label: "Plugins", Icon: Puzzle },
              { id: "move", label: "Moving in", Icon: PackageOpen },
              ...(others.length ? [{ id: "copy", label: "Use on other servers", Icon: Copy }] : []),
            ],
          },
          {
            label: "Data and safety",
            items: [
              { id: "data", label: "Data and events", Icon: Webhook },
              { id: "api", label: "API keys", Icon: KeyRound },
              { id: "security", label: "Security log", Icon: ShieldCheck },
            ],
          },
          { label: "Plan", items: [{ id: "plan", label: "Plan and billing", Icon: CreditCard }, { id: "care", label: "Personal help", Icon: LifeBuoy }] },
        ]),
    { label: text({ en: "Help", de: "Hilfe" }), items: [{ id: "help", label: text({ en: "Ask us", de: "Frag uns" }), Icon: MessageCircleQuestion }] },
    // The areas of the VectoBeat team, only for its roles. Each page checks the role again on the server.
    ...(isTeamRole(user?.role) ? [{ label: text({ en: "VectoBeat team", de: "VectoBeat-Team" }), items: AREA_GROUPS[0].areas.filter((area) => may(user?.role, area.id)).map(({ id, label, Icon }) => ({ id: `team:${id}`, label: text(label), Icon })) }] : []),
  ]

  return groups
}
