/**
 * Custom node:test reporter that generates a rich, self-contained HTML report
 * and a JSON summary.
 *
 * Usage:
 *   node --test --reporter=./tests/reporter.mjs tests/*.test.ts
 *   OR via npm:
 *   npm run test:report
 *
 * Outputs:
 *   test-report/report.html  – richly styled, human-readable HTML report
 *   test-report/results.json – machine-readable JSON summary
 */

import fs from "node:fs"
import path from "node:path"
import { Transform } from "node:stream"
import { buildHtml, getTestStatus } from "./reporter/html.mjs"

const OUT_DIR = path.resolve("test-report")

// ─── Collect all events ────────────────────────────────────────────────────────

const results = {
    suiteStart: null,
    tests: [],
    passes: 0,
    failures: 0,
    skips: 0,
    totalDurationMs: 0,
    startedAt: new Date().toISOString(),
    finishedAt: null,
}

// ─── Reporter Transform Stream ─────────────────────────────────────────────────

export default class HtmlReporter extends Transform {
    constructor() {
        super({ objectMode: true })
    }

    _transform(event, _encoding, callback) {
        try {
            switch (event.type) {
                case "test:pass":
                    results.tests.push(event.data)
                    results.passes++
                    break
                case "test:fail":
                    results.tests.push(event.data)
                    results.failures++
                    break
                case "test:skip":
                    results.tests.push(event.data)
                    results.skips++
                    break
                case "test:diagnostic":
                    // Duration from summary lines like "tests 10, pass 9, fail 1"
                    break
                case "test:summary": {
                    if (event.data?.duration_ms) {
                        results.totalDurationMs = event.data.duration_ms
                    }
                    break
                }
                default:
                    break
            }
        } catch {
            // never let reporter errors abort the run
        }
        callback()
    }

    _flush(callback) {
        results.finishedAt = new Date().toISOString()
        if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true })

        const html = buildHtml(results)
        fs.writeFileSync(path.join(OUT_DIR, "report.html"), html, "utf8")
        fs.writeFileSync(
            path.join(OUT_DIR, "results.json"),
            JSON.stringify(
                {
                    startedAt: results.startedAt,
                    finishedAt: results.finishedAt,
                    totalDurationMs: results.totalDurationMs,
                    total: results.tests.length,
                    passes: results.passes,
                    failures: results.failures,
                    skips: results.skips,
                    passRate: results.tests.length > 0
                        ? ((results.passes / results.tests.length) * 100).toFixed(1) + "%"
                        : "0.0%",
                    tests: results.tests.map((t) => ({
                        name: t.name,
                        status: getTestStatus(t),
                        durationMs: t.details?.duration_ms ?? 0,
                        error: t.details?.error
                            ? { message: t.details.error.message, stack: t.details.error.stack }
                            : null,
                    })),
                },
                null,
                2,
            ),
            "utf8",
        )

        const passColor = results.failures > 0 ? "\x1b[31m" : "\x1b[32m"
        const reset = "\x1b[0m"
        process.stdout.write(
            `\n${passColor}📊 Test report written → test-report/report.html${reset}\n` +
            `   ✅ ${results.passes} passed  ❌ ${results.failures} failed  ⚠️  ${results.skips} skipped\n`,
        )
        callback()
    }
}
