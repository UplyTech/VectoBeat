import { SERVERS } from "../people"
import { expect, PUBLIC_PAGES, settle, signIn, test } from "../helpers"

const German = ({ baseURL }: { baseURL?: string }) => [{ name: "preferred_language", value: "de", url: baseURL! }]

/** 320 px is a window of 1280 px at 400 % zoom (WCAG 1.4.10). German has the longest words. */
test("no page has to be scrolled sideways, not even at 400 % zoom", async ({ page, context, baseURL }) => {
  test.setTimeout(600_000)
  await context.addCookies(German({ baseURL }))
  await page.setViewportSize({ width: 320, height: 640 })
  const wide: string[] = []
  for (const path of PUBLIC_PAGES) {
    await page.goto(path)
    await page.locator("main").first().waitFor()
    const width = await page.evaluate(() => document.documentElement.scrollWidth)
    if (width > 320) wide.push(`${path}: ${width}`)
  }
  expect(wide).toEqual([])
})

test("the panel fits as well", async ({ page, context, baseURL }) => {
  await signIn(context, baseURL!)
  await page.setViewportSize({ width: 320, height: 640 })
  await page.goto(`/control-panel?guild=${SERVERS.pro.id}&view=player`)
  await settle(page)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})
