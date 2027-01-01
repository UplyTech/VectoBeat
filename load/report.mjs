/** Turns the answers of a load test into numbers, a verdict and a page. */
/** More failed answers than this and the run counts as failed. */
export const MOST_ERRORS = 0.01
/** Slower than the earlier report by this factor counts as worse. Machines on GitHub differ, so it is generous. */
export const SLOWER = 1.5
/** The machines of GitHub are not all equally fast: 22 ms on one day and 38 ms on the next say nothing about our code. */
export const NOTICEABLE = 50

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
    if (old?.p95 && part.p95 > old.p95 * SLOWER && part.p95 - old.p95 > NOTICEABLE) problems.push(`${name}: p95 is ${part.p95} ms, it was ${old.p95} ms`)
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
