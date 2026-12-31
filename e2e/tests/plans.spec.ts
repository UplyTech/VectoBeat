import { PERSON, SERVERS } from "../people"
import { expect, signIn, test } from "../helpers"

const panel = (server: { id: string }, view: string) => `/control-panel?guild=${server.id}&view=${view}`

test("the schedule is locked without Pro and open with it", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL!)
  await page.goto(panel(SERVERS.free, "schedule"))
  await expect(page.getByText("Comes with Pro")).toBeVisible()
  await page.goto(panel(SERVERS.pro, "schedule"))
  await expect(page.locator("main h1")).toBeVisible()
  await expect(page.getByText("Comes with Pro")).toHaveCount(0)
})

test("somebody else's server cannot be opened by its address", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL!)
  await page.goto(panel({ id: "999999999999999999" }, "start"))
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Hi ${PERSON.name}. Which server?`)
})

const order = {
  tierId: "starter", billingCycle: "monthly", customerEmail: "mila@example.com", discordId: PERSON.id, guildId: SERVERS.free.id, guildName: SERVERS.free.name,
  ageConfirmed: true, earlyStartConfirmed: true,
}
const key = process.env.STRIPE_SECRET_KEY ?? ""
const selling = /^(sk|rk)_test_\w{20,}/.test(key) && ["1", "true"].includes((process.env.PAYMENTS_ENABLED ?? "").toLowerCase())

test("nobody can order without a session", async ({ request }) => {
  expect((await request.post("/api/checkout", { data: order })).status()).toBe(401)
})

test("while nothing is sold, no payment starts", async ({ context, baseURL }) => {
  test.skip(selling, "Payments are switched on here.")
  await signIn(context, baseURL!)
  const answer = await context.request.post("/api/checkout", { data: order })
  expect(answer.status()).toBe(503)
  expect(await answer.json()).toEqual({ error: "payments_disabled" })
})

test("an order leads to the payment page of Stripe", async ({ context, baseURL }) => {
  test.skip(!selling, "Needs PAYMENTS_ENABLED=true and a test key of Stripe (sk_test_…).")
  await signIn(context, baseURL!)
  // Both confirmations are required by law, so nothing may start without them.
  expect((await context.request.post("/api/checkout", { data: { ...order, ageConfirmed: false } })).status()).toBe(400)
  const answer = await context.request.post("/api/checkout", { data: order })
  expect(answer.status()).toBe(200)
  expect(JSON.stringify(await answer.json())).toContain("https://checkout.stripe.com/")
})
