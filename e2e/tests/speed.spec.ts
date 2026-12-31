import { writeFile } from "node:fs/promises"
import { expect, settle, test } from "../helpers"

type Vitals = { path: string; lcp: number; cls: number; firstByte: number; kilobytes: number }

/** Loading time depends on the machine, so it is only written down. Jumping content does not, so it can fail. */
test("web vitals of the most important pages", async ({ page }) => {
  const all: Vitals[] = []
  await page.addInitScript(() => {
    const seen = { lcp: 0, cls: 0 }
    Object.assign(window, { seen })
    new PerformanceObserver((list) => { for (const entry of list.getEntries()) seen.lcp = entry.startTime }).observe({ type: "largest-contentful-paint", buffered: true })
    new PerformanceObserver((list) => { for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean })[]) if (!entry.hadRecentInput) seen.cls += entry.value }).observe({ type: "layout-shift", buffered: true })
  })
  for (const path of ["/", "/pricing", "/features", "/commands", "/blog", "/guide/first-song"]) {
    await page.goto(path)
    await settle(page)
    all.push(await page.evaluate((path) => {
      const { seen } = window as unknown as { seen: { lcp: number; cls: number } }
      const [page] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[]
      const bytes = (performance.getEntriesByType("resource") as PerformanceResourceTiming[]).reduce((sum, entry) => sum + entry.transferSize, page.transferSize)
      return { path, lcp: Math.round(seen.lcp), cls: Math.round(seen.cls * 1000) / 1000, firstByte: Math.round(page.responseStart), kilobytes: Math.round(bytes / 1024) }
    }, path))
  }
  await writeFile("vitals.json", JSON.stringify(all, null, 2))
  console.table(all)
  // 0.1 is the limit for "good" (web.dev/cls).
  for (const { path, cls } of all) expect.soft(cls, path).toBeLessThan(0.1)
})
