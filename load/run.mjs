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

const PRODUCTION = /(^|\.)vectobeat\.uplytech\.de$/i
/** Pages weigh as much as they are visited: most people only see the first one. */
export const ROUTES = [
  { path: "/", weight: 6 }, { path: "/?lang=de", weight: 4 }, { path: "/commands", weight: 3 }, { path: "/pricing", weight: 3 }, { path: "/features", weight: 2 },
  { path: "/guide/first-song", weight: 2 }, { path: "/blog", weight: 2 }, { path: "/forum", weight: 1 }, { path: "/status", weight: 1 }, { path: "/api/status-summary", weight: 1 },
]
/** More failed answers than this and the run counts as failed. */
export const MOST_ERRORS = 0.01
/** Slower than the earlier report by this factor counts as worse. Machines on GitHub differ, so it is generous. */
export const SLOWER = 1.5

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

/** The value that `share` of all are at or below. */
export const percentile = (sorted, share) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * share) - 1)] : 0)

export const summarise = (answers, seconds) => {
  const times = answers.filter((answer) => !answer.failed).map((answer) => answer.ms).sort((a, b) => a - b)
  const failed = answers.filter((answer) => answer.failed).length
  return {
    requests: answers.length,
    perSecond: seconds ? Math.round((answers.length / seconds) * 10) / 10 : 0,
    failed,
    errorRate: answers.length ? failed / answers.length : 0,
    p50: Math.round(percentile(times, 0.5)), p95: Math.round(percentile(times, 0.95)), p99: Math.round(percentile(times, 0.99)),
  }
}

/** What is worse than allowed, in words. An empty list means passed. */
export const judge = (report, before) => {
  const problems = []
  for (const [name, part] of Object.entries(report.parts)) {
    if (!part.requests) problems.push(`${name}: nothing was requested`)
    if (part.errorRate > MOST_ERRORS) problems.push(`${name}: ${(part.errorRate * 100).toFixed(1)} % of the answers failed, at most ${MOST_ERRORS * 100} % may`)
    const old = before?.parts?.[name]
    if (old?.p95 && part.p95 > old.p95 * SLOWER) problems.push(`${name}: p95 is ${part.p95} ms, it was ${old.p95} ms`)
  }
  return problems
}

const clean = (value) => String(value).replace(/[<>&"]/g, (sign) => `&#${sign.charCodeAt(0)};`)
const table = (caption, head, rows) => `<table><caption>${clean(caption)}</caption><thead><tr>${head.map((cell) => `<th scope="col">${clean(cell)}</th>`).join("")}</tr></thead><tbody>${rows.map(([name, ...cells]) => `<tr><th scope="row">${clean(name)}</th>${cells.map((cell) => `<td>${clean(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table>`
const HEAD = ["", "Requests", "Per second", "Failed", "p50 ms", "p95 ms", "p99 ms"]
const row = (name, part) => [name, part.requests, part.perSecond, part.failed, part.p50, part.p95, part.p99]

export const page = (report, before) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Load test of VectoBeat</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:60rem;margin:2rem auto;padding:0 1rem;color:#1a1024;background:#fff}table{border-collapse:collapse;margin:2rem 0;width:100%}caption{text-align:left;font-weight:700;font-size:1.2rem;margin-bottom:.5rem}th,td{border-bottom:1px solid #ccc;padding:.4rem .6rem;text-align:right}th:first-child{text-align:left}</style>
<h1>Load test: ${report.problems.length ? "failed" : "passed"}</h1>
<p>${clean(report.at)}, ${clean(report.target)}, ${report.visitors} visitors, three times as many in the peak. p95 means: 95 of 100 answers were at least this fast.</p>
${report.problems.length ? `<ul>${report.problems.map((problem) => `<li>${clean(problem)}</li>`).join("")}</ul>` : ""}
${table("By part", HEAD, Object.entries(report.parts).map(([name, part]) => row(name, part)))}
${table("By address", HEAD, Object.entries(report.routes).map(([name, part]) => row(name, part)))}
${table("Every ten seconds", HEAD, report.course.map((part) => row(`${part.second} s, ${part.visitors} visitors`, part)))}
${before ? table(`Compared with ${before.at}`, ["", "p95 before", "p95 now", "Failed before", "Failed now"], Object.entries(report.parts).map(([name, part]) => [name, before.parts?.[name]?.p95 ?? "", part.p95, before.parts?.[name]?.failed ?? "", part.failed])) : ""}
</html>
`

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
