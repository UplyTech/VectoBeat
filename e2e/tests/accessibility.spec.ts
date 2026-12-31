import AxeBuilder from "@axe-core/playwright"
import type { Page } from "@playwright/test"
import { SERVERS } from "../people"
import { expect, HIDDEN_PAGES, PANEL_VIEWS, PUBLIC_PAGES, settle, signIn, test } from "../helpers"

const RULES = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]

// Without movement, so that nothing is measured while it fades in.
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }))

const check = async (page: Page, name: string) => {
  const { violations } = await new AxeBuilder({ page }).withTags(RULES).analyze()
  await test.info().attach(`axe ${name}`, { body: JSON.stringify(violations, null, 2), contentType: "application/json" })
  expect(violations.map((found) => `${found.id}: ${found.nodes.map((node) => node.target.join(" ")).slice(0, 3).join(" | ")}`), name).toEqual([])
}

for (const path of [...PUBLIC_PAGES, ...HIDDEN_PAGES]) {
  test(`${path} meets WCAG 2.2 AA as far as a machine can tell`, async ({ page }) => {
    await page.goto(path)
    await settle(page)
    await check(page, path)
  })
}

for (const view of PANEL_VIEWS) {
  test(`panel, ${view}`, async ({ page, context, baseURL, viewport }) => {
    await signIn(context, baseURL!)
    await page.goto(`/control-panel?guild=${SERVERS.pro.id}&view=${view}`)
    await settle(page)
    // High enough that nothing lies below the menu at the bottom, where it only is until you scroll.
    const height = await page.evaluate(() => Math.max(...[...document.querySelectorAll("*")].map((element) => element.scrollHeight)))
    await page.setViewportSize({ width: viewport!.width, height: height + 300 })
    await check(page, view)
  })
}

test("account and the choice of a server", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL!)
  for (const path of ["/control-panel", "/account"]) {
    await page.goto(path)
    await settle(page)
    await check(page, path)
  }
})

test("the Tab key meets the way past the menu first, and every stop can be seen", async ({ page }) => {
  await page.goto("/")
  await settle(page)
  await page.keyboard.press("Tab")
  await expect(page.getByRole("link", { name: "Skip to content" })).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(page.locator("main")).toBeFocused()

  await page.goto("/")
  await settle(page)
  for (let stop = 0; stop < 25; stop++) {
    await page.keyboard.press("Tab")
    const seen = await page.evaluate(() => {
      const element = document.activeElement
      if (!element || element === document.body) return "nothing has the focus"
      const { width, height } = element.getBoundingClientRect()
      const style = getComputedStyle(element)
      const marked = (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) || style.boxShadow !== "none"
      return width > 0 && height > 0 && marked ? "" : `${element.tagName} ${element.textContent?.trim().slice(0, 40)}`
    })
    expect(seen, `stop ${stop + 1}`).toBe("")
  }
})

test("whoever wants less motion gets no running animation", async ({ page }) => {
  await page.goto("/")
  await settle(page)
  const running = await page.evaluate(() =>
    document.getAnimations().filter((animation) => animation.playState === "running" && Number(animation.effect?.getComputedTiming().duration) > 200 && animation.effect?.getComputedTiming().iterations === Infinity).length)
  expect(running).toBe(0)
})
