import { test as base, type BrowserContext, type Page } from "@playwright/test"
import { PERSON } from "./people"

const address = () => ["10", ...Array.from({ length: 3 }, () => 1 + Math.floor(Math.random() * 250))].join(".")

/** Every test is a visitor of its own: own address (limits count per address), English, and the cookie question answered with no. */
export const test = base.extend({
  context: async ({ context, baseURL }, use) => {
    await context.setExtraHTTPHeaders({ "x-forwarded-for": address() })
    await context.addCookies([{ name: "preferred_language", value: "en", url: baseURL! }])
    await context.addInitScript(() => localStorage.setItem("vectobeat_cookie_consent", JSON.stringify({ analytics: false, acceptedAt: Date.now() })))
    await use(context)
  },
})
export { expect } from "@playwright/test"

export const signIn = async (context: BrowserContext, baseURL: string, session = PERSON.session, id = PERSON.id) => {
  await context.addCookies([{ name: "discord_token", value: session, url: baseURL, httpOnly: true }])
  await context.addInitScript(([id]) => localStorage.setItem("discord_user_id", id), [id])
}

/** E2E_PAGES=/pricing,/blog checks only these, for a small computer. */
const only = process.env.E2E_PAGES?.split(",")
const wanted = (pages: string[]) => (only ? pages.filter((page) => only.includes(page)) : pages)

/** Pages anybody can open. One of each kind is enough where many share a layout. */
export const PUBLIC_PAGES = wanted([
  "/", "/pricing", "/features", "/features/player", "/moods", "/playlists", "/glossary", "/blog", "/forum", "/ideas", "/achievements", "/events", "/ranking",
  "/about", "/roadmap", "/changelog", "/commands", "/support-desk", "/developer", "/stats", "/use-cases/gaming", "/compare", "/enterprise", "/licence", "/reviews",
  "/translate", "/refer", "/test", "/press", "/permissions", "/status", "/guide", "/guide/first-song", "/security-patches", "/technik",
])
/** Open to everybody, but not meant for search engines. */
export const HIDDEN_PAGES = wanted(["/privacy", "/terms", "/imprint", "/widerrufsbelehrung", "/vertraege-kuendigen", "/login", "/welcome", "/newsletter", "/offline"])
export const PANEL_VIEWS = ["start", "player", "playlists", "history", "schedule", "commands", "stats", "share", "dj", "team", "sound", "look", "automation", "connections", "plugins", "move", "copy", "data", "api", "security", "plan", "care", "help"]

/** Pages load data after they appear. Waits until the page has its content and has come to rest. */
export const settle = async (page: Page) => {
  await page.locator("main").first().waitFor()
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined)
}
