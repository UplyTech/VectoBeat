#!/usr/bin/env node
/**
 * Many visitors at once, with nothing but Node.js. Three parts: the number of visitors grows (ramp),
 * jumps (peak) and stays (soak). Writes report.json and report.html. How to use it: docs/testing.md.
 *
 *   LOAD_URL=http://127.0.0.1:3060 node load/run.mjs
 *
 * LOAD_VISITORS=30       visitors at the end of the ramp and during the soak, three times as many in the peak
 * LOAD_MINUTES=2         length of the soak
 * LOAD_BEFORE=old.json   an earlier report.json to compare with
 */
import { mkdir, readFile, writeFile } from "node:fs/promises"
import path from "node:path"
import { setTimeout as wait } from "node:timers/promises"
import { pathToFileURL } from "node:url"
import { judge, page, summarise } from "./report.mjs"

const PRODUCTION = /(^|\.)vectobeat\.uplytech\.de$/i
/** Pages weigh as much as they are visited: most people only see the first one. */
export const ROUTES = [
  { path: "/", weight: 6 }, { path: "/?lang=de", weight: 4 }, { path: "/commands", weight: 3 }, { path: "/pricing", weight: 3 }, { path: "/features", weight: 2 },
  { path: "/guide/first-song", weight: 2 }, { path: "/blog", weight: 2 }, { path: "/forum", weight: 1 }, { path: "/status", weight: 1 }, { path: "/api/status-summary", weight: 1 },
]
export const checkTarget = (address, allowed = process.env.LOAD_ALLOW_PRODUCTION) => {
  const url = new URL(address)
  if (!/^https?:$/.test(url.protocol)) throw new Error("LOAD_URL has to begin with http:// or https://")
  if (PRODUCTION.test(url.hostname) && url.hostname !== "staging-vectobeat.uplytech.de" && allowed !== "the owner agreed") {
    throw new Error("This is the real website. A load test there can take it down for everybody and needs the owner's word.")
  }
  return url.origin
}

export const choose = (routes, random = Math.random()) => {
  let left = random * routes.reduce((sum, route) => sum + route.weight, 0)
  return routes.find((route) => (left -= route.weight) < 0) ?? routes[0]
}

const main = async () => {
  const target = checkTarget(process.env.LOAD_URL ?? "http://127.0.0.1:3060")
  const visitors = Math.min(500, Math.max(1, Number(process.env.LOAD_VISITORS) || 30))
  const soak = Math.min(60, Math.max(0.1, Number(process.env.LOAD_MINUTES) || 2)) * 60
  const out = process.env.LOAD_OUT ?? "load-report"
  const before = process.env.LOAD_BEFORE ? JSON.parse(await readFile(process.env.LOAD_BEFORE, "utf8")) : null
  const parts = [
    { name: "ramp", seconds: Math.min(60, soak), visitors: (share) => Math.max(1, Math.round(visitors * share)) },
    { name: "peak", seconds: Math.min(30, soak), visitors: () => visitors * 3 },
    { name: "soak", seconds: soak, visitors: () => visitors },
  ]

  // Opened once each, so that starting up is not measured. Whatever fails here fails below as well and is counted there.
  for (const { path } of ROUTES) await fetch(target + path, { signal: AbortSignal.timeout(60_000) }).then((answer) => answer.arrayBuffer()).catch(() => undefined)

  const answers = []
  const begin = performance.now()
  let wanted = 0
  let part = parts[0].name
  const running = new Set()
  const visitor = async (number) => {
    while (number < wanted) {
      const route = choose(ROUTES)
      const started = performance.now()
      let failed = false
      try {
        const answer = await fetch(target + route.path, { headers: { "user-agent": "vectobeat-load-test" }, signal: AbortSignal.timeout(30_000) })
        await answer.arrayBuffer()
        failed = !answer.ok
      } catch {
        failed = true
      }
      const ended = performance.now()
      answers.push({ part, path: route.path, ms: ended - started, failed, second: (ended - begin) / 1000, visitors: wanted })
      // People read before they click on.
      await wait(1000 + Math.random() * 2000)
    }
    running.delete(number)
  }
  for (const stage of parts) {
    part = stage.name
    const start = performance.now()
    for (let share = 0; share < 1; share = (performance.now() - start) / 1000 / stage.seconds) {
      wanted = stage.visitors(share)
      for (let number = 0; number < wanted; number++) if (!running.has(number)) { running.add(number); void visitor(number) }
      await wait(250)
    }
    console.log(`${stage.name}: ${answers.filter((answer) => answer.part === stage.name).length} requests`)
  }
  wanted = 0
  for (let tries = 0; running.size && tries < 140; tries++) await wait(250)

  const group = (key) => Map.groupBy(answers, key)
  const report = {
    at: new Date().toISOString(), target, visitors,
    parts: Object.fromEntries(parts.map((stage) => [stage.name, summarise(answers.filter((answer) => answer.part === stage.name), stage.seconds)])),
    routes: Object.fromEntries([...group((answer) => answer.path)].map(([path, list]) => [path, summarise(list, parts.reduce((sum, stage) => sum + stage.seconds, 0))])),
    course: [...group((answer) => Math.floor(answer.second / 10) * 10)].map(([second, list]) => ({ second, visitors: Math.max(...list.map((answer) => answer.visitors)), ...summarise(list, 10) })),
    problems: [],
  }
  report.problems = judge(report, before)
  await mkdir(out, { recursive: true })
  await writeFile(path.join(out, "report.json"), JSON.stringify(report, null, 2))
  await writeFile(path.join(out, "report.html"), page(report, before))
  console.table(Object.fromEntries(Object.entries(report.parts).map(([name, value]) => [name, { ...value, errorRate: `${(value.errorRate * 100).toFixed(2)} %` }])))
  for (const problem of report.problems) console.error(problem)
  process.exitCode = report.problems.length ? 1 : 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
