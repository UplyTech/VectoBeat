import { verifyRequestForUser } from "@/lib/auth"
import { ensureStripeCustomerForUser } from "@/lib/stripe-customers"
import { paymentsEnabled } from "@/lib/payments"
import { paidPlanOf } from "@/lib/stripe-tier"
import { startCheckout, type CheckoutDeps } from "./_parts/start"
import { readCheckout } from "./_parts/read"

export const createCheckoutHandlers = (deps: CheckoutDeps = {}) => {
  const verifyUser = deps.verifyUser ?? verifyRequestForUser
  const ensureCustomer = deps.ensureCustomer ?? ensureStripeCustomerForUser
  const paymentsOn = deps.paymentsOn ?? (() => paymentsEnabled())
  return {
    POST: startCheckout({ verifyUser, ensureCustomer, paymentsOn, paidPlan: deps.paidPlan ?? paidPlanOf }),
    GET: readCheckout(verifyUser),
  }
}

const defaultHandlers = createCheckoutHandlers()
export const POST = defaultHandlers.POST
export const GET = defaultHandlers.GET
