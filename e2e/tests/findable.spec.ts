import type { Page } from "@playwright/test"
import { expect, HIDDEN_PAGES, PUBLIC_PAGES, test } from "../helpers"

const LIVE = "https://vectobeat.uplytech.de"

/** The page as a crawler gets it: plain HTML, no cookie and no wish for a language. */
const read = async (page: Page, address: string) => {
  const answer = await page.request.fetch(address, { headers: { cookie: "", "accept-language": "" }, maxRetries: 2 })
  expect.soft(answer.status(), address).toBe(200)
  return page.evaluate((html) => {
    const found = new DOMParser().parseFromString(html, "text/html")
    const get = (selector: string, attribute: string) => found.querySelector(selector)?.getAttribute(attribute) ?? null
    return {
      title: found.title,
      language: found.documentElement.lang,
      description: get('meta[name="description"]', "content") ?? "",
      canonical: get('link[rel="canonical"]', "href"),
      robots: get('meta[name="robots"]', "content") ?? "",
      picture: get('meta[property="og:image"]', "content"),
      others: [...found.querySelectorAll('link[rel="alternate"][hreflang]')].map((link) => link.getAttribute("hreflang")),
      data: [...found.querySelectorAll('script[type="application/ld+json"]')].map((script) => JSON.parse(script.textContent ?? "") as unknown),
      headings: found.querySelectorAll("h1").length,
    }
  }, await answer.text())
}

for (const language of ["en", "de"]) {
  test(`every public page describes itself, ${language}`, async ({ page }) => {
    test.setTimeout(600_000)
    const titles = new Map<string, string>()
    for (const path of PUBLIC_PAGES) {
      if (path === "/technik") continue // has its own rule
      const wanted = language === "en" ? path : `${path}?lang=${language}`
      const found = await read(page, wanted)
      expect.soft(found.language, wanted).toBe(language)
      expect.soft(found.headings, `${wanted}: one main heading`).toBe(1)
      expect.soft(found.robots, wanted).not.toContain("noindex")
      expect.soft(found.description.length, `${wanted}: description`).toBeGreaterThan(30)
      expect.soft(found.picture, wanted).toBeTruthy()
      expect.soft(found.canonical, wanted).toBe(new URL(wanted, LIVE).toString().replace(/\/$/, ""))
      expect.soft(found.others, wanted).toEqual(expect.arrayContaining(["en", "de", "x-default"]))
      expect.soft(titles.get(found.title), `${wanted} has the title of another page`).toBeUndefined()
      titles.set(found.title, wanted)
    }
  })
}

test("hidden pages say so", async ({ page }) => {
  test.setTimeout(300_000)
  for (const path of [...HIDDEN_PAGES, "/control-panel", "/account", "/success", "/failed", "/two-factor"]) {
    const html = await (await page.request.get(path)).text()
    expect.soft(html, path).toMatch(/<meta name="robots" content="noindex/)
  }
})

test("sitemap, robots.txt and llms.txt", async ({ request }) => {
  const sitemap = await (await request.get("/sitemap.xml")).text()
  const addresses = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1])
  expect(addresses).toContain(`${LIVE}/pricing?lang=de`)
  expect(new Set(addresses).size).toBe(addresses.length)
  for (const path of HIDDEN_PAGES) expect(addresses).not.toContain(LIVE + path)
  expect(await (await request.get("/robots.txt")).text()).toContain(`${LIVE}/sitemap.xml`)
  const summary = await request.get("/llms.txt")
  expect(await summary.text()).toMatch(/^# VectoBeat\n/)
  expect(summary.headers()["cache-control"]).toContain("max-age")
})

test("before consent the pages load nothing from anybody else", async ({ page, baseURL }) => {
  test.setTimeout(600_000)
  const foreign = new Set<string>()
  page.on("request", (request) => {
    const { origin, protocol } = new URL(request.url())
    if (protocol.startsWith("http") && origin !== new URL(baseURL!).origin) foreign.add(origin)
  })
  for (const path of PUBLIC_PAGES) await page.goto(path)
  expect([...foreign]).toEqual([])
})
