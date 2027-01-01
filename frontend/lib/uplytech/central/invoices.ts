/** Invoices of the other side. */
import { TeamError } from "@/lib/team/errors"
import { readPerson } from "@/lib/team/people"
import type { Db } from "@/lib/team/tickets"
import { logError } from "@/lib/utils/error-handling"

export const accountIn = async (id: string, db: Db) => {
  const person = await readPerson(id, db)
  const linked: Db | null = await db.uplytechAccount.findUnique({ where: { discordId: id } })
  return { ...person, uplytechAccount: linked ? { id: linked.accountId as string, since: new Date(linked.linkedAt).toISOString() } : null }
}

/** Invoices stay with Stripe. Sums and states only, no address. */
export const listInvoices = async (id: string, db: Db) => {
  if (!(await db.userProfile.findUnique({ where: { discordId: id }, select: { discordId: true } }))) throw new TeamError(404, "not_found")
  const contact: Db | null = await db.userContact.findUnique({ where: { discordId: id }, select: { stripeCustomerId: true } })
  if (!contact?.stripeCustomerId) return { invoices: [] }
  try {
    const { stripe } = await import("@/lib/stripe")
    const { data } = await stripe.invoices.list({ customer: contact.stripeCustomerId, limit: 100 })
    return { invoices: data.map((invoice) => ({ id: invoice.id, number: invoice.number, status: invoice.status, currency: invoice.currency, total: invoice.total, paid: invoice.amount_paid, createdAt: new Date(invoice.created * 1000).toISOString(), dueAt: invoice.due_date ? new Date(invoice.due_date * 1000).toISOString() : null })) }
  } catch (error) {
    logError("[VectoBeat] Invoices for UplyTech not loaded:", new Error(error instanceof Error ? error.name : "unknown"))
    throw new TeamError(502, "service_away")
  }
}
