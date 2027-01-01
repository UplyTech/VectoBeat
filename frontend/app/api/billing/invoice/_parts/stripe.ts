/** Reads the invoice at Stripe. */
import { periodEnd } from "@/lib/stripe-period"
import { stripe } from "@/lib/stripe"
import type Stripe from "stripe"

export const retrieveFromCheckout = async (sessionId: string) => {
  const session = await stripe.checkout.sessions.retrieve(sessionId, {
    expand: ["line_items", "customer_details.address"],
  })
  if (!session) return null
  const paidUntil = periodEnd(typeof session.subscription === "object" ? session.subscription : null) ?? new Date()
  return {
    invoiceNumber: session.id,
    issueDate: new Date().toISOString(),
    dueDate: paidUntil.toISOString(),
    customerName: session.customer_details?.name || null,
    customerEmail: session.customer_details?.email || "",
    customerAddress: session.customer_details?.address,
    currency: session.currency || "eur",
    lineItems:
      session.line_items?.data.map((item) => ({
        description:
          item.description ||
          (typeof item.price?.product === "object" && item.price?.product
            ? (item.price.product as Stripe.Product).name
            : null) ||
          null,
        quantity: item.quantity || 1,
        unitAmount: item.price?.unit_amount ?? item.amount_subtotal ?? 0,
        totalAmount: item.amount_total ?? (item.price?.unit_amount ?? 0) * (item.quantity || 1),
      })) ?? [],
    subtotal: (session.amount_subtotal as number) ?? session.amount_total ?? 0,
    taxAmount: (session.total_details?.amount_tax as number) ?? 0,
    total: session.amount_total ?? 0,
    paymentStatus: session.payment_status ?? null,
    customerId:
      typeof session.customer === "string"
        ? session.customer
        : (session.customer as Stripe.Customer | null)?.id ?? session.customer_details?.email ?? "",
  }
}

export const retrieveFromSubscription = async (subscriptionId: string) => {
  const subscription = await stripe.subscriptions.retrieve(subscriptionId, {
    expand: ["latest_invoice", "latest_invoice.lines", "customer"],
  })
  if (!subscription) return null
  const invoice = subscription.latest_invoice as Stripe.Invoice
  const customer = (subscription.customer as Stripe.Customer) ?? undefined
  const lines = invoice?.lines?.data ?? []
  return {
    invoiceNumber: invoice?.id || subscription.id,
    issueDate: invoice?.created ? new Date(invoice.created * 1000).toISOString() : new Date().toISOString(),
    dueDate: invoice?.due_date ? new Date(invoice.due_date * 1000).toISOString() : new Date().toISOString(),
    customerName: customer?.name || invoice?.customer_name || null,
    customerEmail: customer?.email || invoice?.customer_email || "",
    customerAddress: customer?.address || invoice?.customer_address,
    currency: invoice?.currency || subscription.currency || "eur",
    lineItems: lines.map((item: any) => {
      const planNickname =
        typeof item?.plan?.nickname === "string" ? item.plan.nickname : undefined
      const amountSubtotal = typeof item?.amount_subtotal === "number" ? item.amount_subtotal : null
      const amountExTax = typeof item?.amount_excluding_tax === "number" ? item.amount_excluding_tax : null
      const unitAmount = typeof item?.price?.unit_amount === "number" ? item.price.unit_amount : undefined
      return {
        description: item.description || planNickname || null,
        quantity: item.quantity || 1,
        unitAmount: unitAmount ?? amountSubtotal ?? 0,
        totalAmount: item.amount ?? amountExTax ?? 0,
      }
    }),
    subtotal: typeof (invoice as any)?.amount_subtotal === "number" ? (invoice as any).amount_subtotal : invoice?.amount_due ?? 0,
    taxAmount: typeof (invoice as any)?.amount_tax === "number" ? (invoice as any).amount_tax : 0,
    total: invoice?.amount_paid ?? invoice?.amount_due ?? 0,
    paymentStatus: invoice?.status ?? subscription.status ?? null,
    customerId:
      typeof subscription.customer === "string"
        ? subscription.customer
        : ((subscription.customer as Stripe.Customer | null)?.id ?? invoice?.customer_email ?? ""),
  }
}

export type Invoice = NonNullable<Awaited<ReturnType<typeof retrieveFromCheckout>>>
