#!/usr/bin/env node
/**
 * Takes full-page screenshots of the routes in routes.json, desktop 1440x900 and phone 390x844.
 *
 * Env: SHOT_BASE (origin of the running app), SHOT_OUT (output dir, default /w/shots-out).
 * routes.json: [{ "name": "home", "path": "/en", "note": "optional" }, ...]  (at most 10)
 * Optional login.mjs next to this file: `export default async function login(page, base)` runs once
 * per viewport before the shots (e.g. sets a demo session cookie that the mock API accepts).
 *
 * Never fails on a broken page: status, console errors and final URL go to report.json so the
 * result can be judged afterwards. Exits 1 only when no image could be taken at all.
 */
import { chromium } from 'playwright'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const base = (process.env.SHOT_BASE || 'http://127.0.0.1:3900').replace(/\/$/, '')
const out = process.env.SHOT_OUT || '/w/shots-out'
const routes = JSON.parse(readFileSync(join(here, 'routes.json'), 'utf8')).slice(0, 10)
const loginFile = join(here, 'login.mjs')
const login = existsSync(loginFile) ? (await import(pathToFileURL(loginFile).href)).default : null

const viewports = {
  desktop: { viewport: { width: 1440, height: 900 } },
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
}
const FREEZE =
  '*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}'

mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
const report = []
let taken = 0
try {
  for (const [vp, opts] of Object.entries(viewports)) {
    const context = await browser.newContext({ ...opts, reducedMotion: 'reduce', colorScheme: 'light' })
    const page = await context.newPage()
    const errors = []
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 300))
    })
    page.on('pageerror', (e) => errors.push(`pageerror: ${String(e.message).slice(0, 300)}`))
    if (login) {
      try {
        await login(page, base)
      } catch (e) {
        report.push({ viewport: vp, name: '(login)', error: String(e) })
      }
    }
    for (const r of routes) {
      errors.length = 0
      const entry = { viewport: vp, name: r.name, path: r.path, note: r.note || '' }
      try {
        const res = await page.goto(base + r.path, { waitUntil: 'load', timeout: 60_000 })
        entry.status = res ? res.status() : null
        await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {})
        await page.addStyleTag({ content: FREEZE }).catch(() => {})
        await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {})
        // Scroll once so lazy images and in-view reveals are painted, then back to the top.
        await page
          .evaluate(async () => {
            const step = Math.max(300, window.innerHeight - 100)
            for (let y = 0; y < document.body.scrollHeight && y < 20000; y += step) {
              window.scrollTo(0, y)
              await new Promise((r) => setTimeout(r, 80))
            }
            window.scrollTo(0, 0)
          })
          .catch(() => {})
        await page.waitForTimeout(500)
        entry.finalUrl = page.url().replace(base, '')
        entry.title = await page.title().catch(() => '')
        await page.screenshot({ path: join(out, `${r.name}-${vp}.png`), fullPage: true })
        taken++
      } catch (e) {
        entry.error = String(e).slice(0, 300)
      }
      entry.consoleErrors = [...errors]
      report.push(entry)
      console.log(JSON.stringify({ ...entry, consoleErrors: entry.consoleErrors.length }))
    }
    await context.close()
  }
} finally {
  await browser.close()
  writeFileSync(join(out, 'report.json'), JSON.stringify(report, null, 2))
}
if (taken === 0) {
  console.error('::error::No screenshot could be taken.')
  process.exit(1)
}
