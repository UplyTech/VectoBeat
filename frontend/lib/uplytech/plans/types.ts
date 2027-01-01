/** What a plan from the other side looks like. */
import type { MembershipTier } from "@/lib/memberships"
import type { ClientDeps } from "../client"
import type { UplytechConfig } from "../config"
import type { Store } from "../store"

export type CentralPlan = { tier: MembershipTier; until: string | null; license: string | null; at: number }
export type Raw = any
export type Deps = Omit<ClientDeps, "config"> & { config?: () => UplytechConfig | null; store?: Store; now?: () => number; collectMs?: number; mostMs?: number }
