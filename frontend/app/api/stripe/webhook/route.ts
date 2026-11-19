/**
 * Alias of the one Stripe webhook handler (security review F4). Both URLs run
 * the same code, so the legal duties after checkout (§ 309 Nr. 9, § 312f BGB)
 * never depend on which URL is registered in Stripe. Register
 * /api/webhooks/stripe; see docs/deployment.md.
 */
export { POST } from "@/app/api/webhooks/stripe/route"
