/** Requests in the form of the team area. */
import { ACTIVE_SUBSCRIPTION_STATUSES } from "@/lib/db"
import { getPrismaClient } from "@/lib/prisma"
import { TeamError } from "./errors"
import { may } from "./roles"

export type Db = Record<string, any>

export const teamDb = (): Db => {
  const client = getPrismaClient()
  if (!client) throw new TeamError(503, "no_database")
  return client as unknown as Db
}

/** Every way in ends in the same list. */
export const TICKET_SOURCES = ["desk", "form", "mail", "discord", "chat"] as const

export type TicketSource = (typeof TICKET_SOURCES)[number]

export type TicketRow = {
  id: string
  subject: string | null
  name: string
  status: string
  priority: string
  topic: string | null
  source: TicketSource
  assignedTo: string | null
  assignedName: string | null
  createdAt: string
  updatedAt: string
  /** The last word came from the customer. */
  waiting: boolean
  /** The person or their server has a paid plan. The price list promises that they are answered first. */
  paid: boolean
}

export const OPEN = ["open", "waiting"]
export const PAGE = 30
export const LONGEST = 10_000

/** Who answers for us. The role is stored with every message. */
export const fromTeam = (role: unknown) => may(role, "tickets", "change")

const sourceOf = (row: Db, hasThread: boolean): TicketSource => TICKET_SOURCES.find((source) => source === row.source) ?? (hasThread ? "desk" : "form")

export const rowOf = (row: Db, last: Db | undefined, paid = false): TicketRow => ({
  id: row.id,
  subject: row.subject,
  name: row.name,
  status: row.status,
  priority: row.priority,
  topic: row.topic,
  source: sourceOf(row, Boolean(last)),
  assignedTo: row.assignedTo ?? null,
  assignedName: row.assignedName ?? null,
  createdAt: new Date(row.createdAt).toISOString(),
  updatedAt: new Date(row.updatedAt).toISOString(),
  waiting: OPEN.includes(row.status) && (last ? !fromTeam(last.role) : !row.response),
  paid,
})

/** Tickets whose person or server has a plan that is running and is not Free. */
export const paidOnes = async (rows: Db[], db: Db): Promise<Set<string>> => {
  const [people, guilds] = (["discordId", "guildId"] as const).map((key) => [...new Set(rows.map((row) => row[key] as string | null).filter(Boolean))] as string[])
  if (!people.length && !guilds.length) return new Set()
  const plans: Db[] = await db.subscription.findMany({ where: { status: { in: [...ACTIVE_SUBSCRIPTION_STATUSES] }, NOT: { tier: "free" }, OR: [{ discordId: { in: people } }, { guildId: { in: guilds } }] }, select: { discordId: true, guildId: true } })
  const [who, where] = [new Set(plans.map((plan) => plan.discordId)), new Set(plans.map((plan) => plan.guildId))]
  return new Set(rows.filter((row) => who.has(row.discordId) || where.has(row.guildId)).map((row) => row.id as string))
}

/** What waits for us comes first, then what is urgent, then paid plans, and the longest wait on top. */
const place = (row: TicketRow) => (row.waiting ? 0 : 8) + (row.priority === "urgent" ? 0 : row.priority === "low" ? 4 : row.paid ? 1 : 2)

export const inLine = (one: TicketRow, other: TicketRow) => place(one) - place(other) || one.updatedAt.localeCompare(other.updatedAt)

/** So many open tickets are put in line. More than that would be a problem of its own. */
export const LINE = 500
