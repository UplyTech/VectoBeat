/**
 * Issue #55 (review C1/C2): no invented hosting, certification or support
 * promises in user-facing sources of the panel and the bot.
 * Reads files only; no network.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"

const frontendRoot = path.resolve(__dirname, "..")
const repoRoot = path.resolve(frontendRoot, "..")

const SOURCE_DIRS = [
  path.join(frontendRoot, "app"),
  path.join(frontendRoot, "components"),
  path.join(frontendRoot, "lib"),
  path.join(frontendRoot, "hooks"),
  path.join(frontendRoot, "pages"),
  path.join(repoRoot, "bot", "src"),
]
const EXTENSIONS = new Set([".ts", ".tsx", ".js", ".jsx", ".mjs", ".py", ".json", ".md", ".txt", ".yml", ".yaml"])

const listFiles = (dir: string): string[] => {
  if (!fs.existsSync(dir)) return []
  const out: string[] = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === "__pycache__" || entry.name.startsWith(".")) continue
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) out.push(...listFiles(full))
    else if (EXTENSIONS.has(path.extname(entry.name))) out.push(full)
  }
  return out
}

const FILES = SOURCE_DIRS.flatMap(listFiles)

const findHits = (pattern: RegExp) => {
  const hits: string[] = []
  for (const file of FILES) {
    const lines = fs.readFileSync(file, "utf8").split(/\r?\n/)
    lines.forEach((line, index) => {
      if (pattern.test(line)) hits.push(`${path.relative(repoRoot, file)}:${index + 1}: ${line.trim().slice(0, 120)}`)
    })
  }
  return hits
}

test("source scan covers the panel and the bot", () => {
  assert.ok(FILES.some((file) => file.includes(`${path.sep}app${path.sep}`)), "frontend app files missing")
  assert.ok(FILES.some((file) => file.endsWith(".py")), "bot sources missing")
})

test("C1: no invented hosting regions, certifications or audits", () => {
  assert.equal(fs.existsSync(path.join(frontendRoot, "lib", "data-residency.ts")), false)
  const pattern =
    /SOC ?2|ISO\/?(IEC)? ?27001|FedRAMP|HIPAA|\bAWS\b|eu-central-1|eu-west-1|us-east-1|us-west-2|Last audit|attestation for auditors|Chief Trust/i
  assert.deepEqual(findHits(pattern), [])
})

test("C2: no 24/7, SLA, on-call, TAM, uptime or multi-region promises and no invented testimonials", () => {
  const pattern =
    /24\/7|24x7|<\s?4 ?h\b|under 4h|\bSLA:|minute SLA|[Oo]n-call (engineer|staff|desk|crew)|\bTAM\b|99[.,]9 ?%|uptime guarantee|[Mm]ulti-region|EU ?\/ ?US ?\/ ?APAC|guaranteed response window|GDPR[- ]compliant|DSGVO-konform|audit-ready|Esports Lead|regional routing|Global clusters|incident bridge|[Ww]hite-glove|Loved by \{\{servers\}\}/
  assert.deepEqual(findHits(pattern), [])
})

test("C2: support wording matches the terms (2 working days, paid plans first)", () => {
  const wording: Record<string, RegExp> = {
    "app/pricing/page.tsx": /usually reply to support requests within 2 working days; paid plans are answered first/,
    "app/support-desk/page.tsx": /usually reply within 2 working days, paid plans first/,
    "lib/faq.ts": /usually reply within 2 working days and answer requests about paid plans first/,
  }
  for (const [file, expected] of Object.entries(wording)) {
    assert.match(fs.readFileSync(path.join(frontendRoot, file), "utf8"), expected, `${file}: support wording`)
  }
})

test("security review: only regions that exist are offered (one server in Germany)", () => {
  const plans = JSON.parse(fs.readFileSync(path.join(repoRoot, "plan-capabilities.json"), "utf8")) as {
    tiers?: Record<string, { serverSettings?: { allowedLavalinkRegions?: string[] } }>
  } & Record<string, unknown>
  const regions = new Set<string>()
  JSON.stringify(plans, (key, value) => {
    if (key === "allowedLavalinkRegions" && Array.isArray(value)) value.forEach((region: string) => regions.add(region))
    return value
  })
  assert.ok(regions.size > 0, "plan file has region lists")
  assert.deepEqual([...regions].filter((region) => !["auto", "eu"].includes(region)), [])
  const settings = fs.readFileSync(path.join(frontendRoot, "lib", "server-settings.ts"), "utf8")
  const panel = fs.readFileSync(path.join(frontendRoot, "app", "control-panel", "page.tsx"), "utf8")
  for (const source of [settings, panel]) {
    assert.doesNotMatch(source, /United States|"APAC"|value: "us"|value: "apac"/)
  }
  assert.doesNotMatch(panel, /seamlessly move players/)
  assert.match(fs.readFileSync(path.join(repoRoot, "bot", "src", "configs", "schema.py"), "utf8"), /region: str = "eu"/)
})

test("security review: no response-time promise (slaMinutes) in the plans or the concierge API", () => {
  assert.doesNotMatch(fs.readFileSync(path.join(repoRoot, "plan-capabilities.json"), "utf8"), /slaMinutes/)
  for (const file of ["app/api/concierge/route.ts", "app/api/bot/concierge/route.ts", "lib/plan-capabilities.ts"]) {
    assert.doesNotMatch(fs.readFileSync(path.join(frontendRoot, file), "utf8"), /slaMinutes/, file)
  }
})

test("security review: no dedicated account manager or success pod promise (one-person business)", () => {
  assert.deepEqual(findHits(/account manager|dedicated success pod|dedicated scale pod|your (success )?pod\b|dedicated coverage/i), [])
})

// Security review: the documentation must not make these claims either.
const DOC_FILES = [
  ...listFiles(path.join(repoRoot, "docs")),
  ...["README.md", "SECURITY.md", "CONTRIBUTING.md", "CHANGELOG.md", "frontend/README.md", "bot/README.md"]
    .map((file) => path.join(repoRoot, file))
    .filter((file) => fs.existsSync(file)),
]

const findDocHits = (pattern: RegExp) => {
  const hits: string[] = []
  for (const file of DOC_FILES) {
    fs.readFileSync(file, "utf8")
      .split(/\r?\n/)
      .forEach((line, index) => {
        if (pattern.test(line)) hits.push(`${path.relative(repoRoot, file)}:${index + 1}: ${line.trim().slice(0, 120)}`)
      })
  }
  return hits
}

test("docs: no certification, compliance, 24/7, uptime or account-manager claims", () => {
  assert.ok(DOC_FILES.some((file) => file.endsWith(`security${path.sep}api-security.md`)), "docs scanned")
  // AWS stays allowed only as the optional S3/CLI delivery target of compliance exports.
  const certifications =
    /SOC ?2|ISO\/?(IEC)? ?27001|FedRAMP|HIPAA|\bSOX\b|Sarbanes|PCI[- ]DSS|\bCCPA\b|\bAWS\b(?! (S3|CLI))|Route 53 health checks? (per|include)|Last audit|Chief Trust/i
  const promises =
    /24\/7|24x7|<\s?4 ?h\b|\bSLA:|minute SLA|\bTAM\b|99[.,]9 ?%|uptime guarantee|[Mm]ulti-region|EU ?\/ ?US ?\/ ?APAC|GDPR[- ]compliant|DSGVO-konform|audit-ready|regional routing|[Ww]hite-glove|50,000\+|account manager|dedicated success pod/i
  assert.deepEqual(findDocHits(certifications), [])
  assert.deepEqual(findDocHits(promises), [])
})

test("review N3: old saved regions (us, apac) are shown as auto in the panel", () => {
  const panel = fs.readFileSync(path.join(frontendRoot, "app", "control-panel", "page.tsx"), "utf8")
  assert.match(panel, /const desiredRegion = storedRegion in regionLabels \? storedRegion : "auto"/)
  assert.match(panel, /value=\{desiredRegion\}/)
  assert.doesNotMatch(panel, /desiredRegion\.toUpperCase\(\)/)
  const labels = { auto: "Auto", eu: "Europe (Germany)" } as Record<string, string>
  const show = (stored: string) => labels[stored in labels ? stored : "auto"]
  assert.deepEqual(["us", "apac", "eu", "auto"].map(show), ["Auto", "Auto", "Europe (Germany)", "Auto"])
})
