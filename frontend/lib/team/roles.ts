import type { Words } from "@/lib/i18n/translate"

/**
 * Who of the VectoBeat team may see and change what. This file is the only
 * place for it: pages, sidebar and routes all ask `may()`.
 * Tested in tests/team-roles.test.ts, described in docs/team.md.
 */
export const TEAM_ROLES = ["admin", "operator", "developer", "support", "moderator", "translator"] as const
export type TeamRole = (typeof TEAM_ROLES)[number]

export const ROLE_NAMES: Record<TeamRole, Words> = {
  admin: { en: "Owner", de: "Besitzer" },
  operator: { en: "Operations", de: "Betrieb" },
  developer: { en: "Development", de: "Entwicklung" },
  support: { en: "Support", de: "Support" },
  moderator: { en: "Moderation", de: "Moderation" },
  translator: { en: "Translation", de: "Übersetzung" },
}

type Rights = { see: readonly TeamRole[]; change: readonly TeamRole[] }
const LEADS = ["admin", "operator"] as const
const TECH = [...LEADS, "developer"] as const
const HELP = [...LEADS, "support"] as const
const ORDER = [...LEADS, "moderator"] as const
const both = (roles: readonly TeamRole[]): Rights => ({ see: roles, change: roles })

const RIGHTS = {
  today: { see: TEAM_ROLES, change: [] },
  tickets: both(HELP),
  mail: both(HELP),
  // Everybody who turns a ticket or an error into an issue has to see it afterwards.
  github: { see: [...TECH, "support"], change: TECH },
  errors: both(TECH),
  people: both(HELP),
  testers: both(HELP),
  translations: { see: [...TECH, "translator"], change: [...LEADS, "translator"] },
  appeals: both(ORDER),
  forum: both(ORDER),
  blog: both(LEADS),
  newsletter: both(LEADS),
  plans: { see: HELP, change: LEADS },
  enterprise: both(LEADS),
  plugins: both(TECH),
  bot: both(TECH),
  autoqueue: { see: TECH, change: TECH },
  servers: both(TECH),
  system: { see: TECH, change: LEADS },
  logs: { see: TECH, change: [] },
  // Passwords of all services, so not for everybody who writes code.
  keys: both(LEADS),
  // Also needs a 2FA code, see lib/settings/access.ts.
  settings: both(LEADS),
  privacy: both(LEADS),
  uplytech: both(LEADS),
} as const satisfies Record<string, Rights>

export type TeamArea = keyof typeof RIGHTS
export type Level = keyof Rights
export const AREAS = Object.keys(RIGHTS) as TeamArea[]

export const isTeamRole = (role: unknown): role is TeamRole => (TEAM_ROLES as readonly unknown[]).includes(role)
export const may = (role: unknown, area: TeamArea, level: Level = "see") => (RIGHTS[area][level] as readonly unknown[]).includes(role)
export const areasFor = (role: unknown) => AREAS.filter((area) => may(role, area))

/** Putting code into the main branch and deciding who belongs to the team stay with the owner. */
export const mayMerge = (role: unknown) => role === "admin"
export const mayGiveRoles = (role: unknown) => role === "admin"
/** Opening an issue from a ticket or an error. */
export const mayReport = (role: unknown) => may(role, "github")
