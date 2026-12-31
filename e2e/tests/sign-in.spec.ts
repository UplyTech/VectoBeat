import { PERSON, SERVERS } from "../people"
import { expect, signIn, test } from "../helpers"

test("signing in goes to Discord with a protected request", async ({ page, request }) => {
  await page.goto("/login")
  await expect(page.getByRole("link", { name: "Sign in with Discord" })).toHaveAttribute("href", /discord/)

  const answer = await request.get("/api/auth/discord/login", { maxRedirects: 0 })
  expect(answer.status()).toBe(307)
  const address = new URL(answer.headers().location)
  expect(address.origin + address.pathname).toBe("https://discord.com/api/oauth2/authorize")
  expect(address.searchParams.get("code_challenge_method")).toBe("S256")
  expect(address.searchParams.get("redirect_uri")).toMatch(/\/api\/auth\/discord\/callback$/)
  expect(answer.headers()["set-cookie"]).toMatch(/discord_pkce_verifier=.*HttpOnly/i)
})

test("without a session the panel stays closed", async ({ page }) => {
  await page.goto("/control-panel")
  await expect(page.getByRole("heading", { level: 1 })).toContainText("behind this door")
  await expect(page.getByText(SERVERS.pro.name)).toHaveCount(0)
})

test("a made-up session does not open it either", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL!, "made-up")
  await page.goto("/control-panel")
  await expect(page.getByRole("heading", { level: 1 })).toContainText("behind this door")
})

test("with a session: own servers, choose one, and back", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL!)
  await page.goto("/control-panel")
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Hi ${PERSON.name}. Which server?`)
  // Without the bot there is only the invitation.
  await expect(page.getByRole("button", { name: SERVERS.withoutBot.name })).toHaveCount(0)
  await expect(page.getByRole("link", { name: "Add bot" })).toHaveAttribute("href", new RegExp(SERVERS.withoutBot.id))

  await page.getByRole("button", { name: SERVERS.free.name }).click()
  await expect(page).toHaveURL(new RegExp(`guild=${SERVERS.free.id}`))
  await expect(page.locator("main h1")).toBeVisible()

  await page.goBack()
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`Hi ${PERSON.name}. Which server?`)
})
