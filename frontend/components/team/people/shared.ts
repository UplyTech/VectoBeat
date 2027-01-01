/** What several files here share. */
import { isTeamRole, ROLE_NAMES } from "@/lib/team/roles"
import type { Words } from "@/lib/i18n/translate"

export const OTHER_ROLES: Record<string, Words> = { member: { en: "Customer", de: "Kunde" }, partner: { en: "Partner", de: "Partner" }, supporter: { en: "Supporter", de: "Unterstützer" } }
export const roleName = (role: string): Words => (isTeamRole(role) ? ROLE_NAMES[role] : (OTHER_ROLES[role] ?? { en: role, de: role }))
