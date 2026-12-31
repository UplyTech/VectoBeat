import { test } from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import path from "node:path"
import { buildContentSecurityPolicy } from "../lib/csp.mjs"
import { domainCheck, reviewPlaces } from "../lib/reviews"

test("without an address nothing is shown", () => {
  assert.deepEqual(reviewPlaces({}), [])
  assert.equal(domainCheck({}), null)
  assert.equal(domainCheck({ GRIDINSOFT_URL: "" }), null)
})

test("only a page at the service itself counts", () => {
  const page = "https://gridinsoft.com/online-virus-scanner/url/vectobeat-uplytech-de"
  assert.equal(domainCheck({ GRIDINSOFT_URL: page }), page)
  for (const wrong of ["https://gridinsoft.com/", "http://gridinsoft.com/x", "https://gridinsoft.com.example.org/x", "https://notgridinsoft.com/x", "javascript:alert(1)"]) assert.equal(domainCheck({ GRIDINSOFT_URL: wrong }), null)
  assert.deepEqual(reviewPlaces({ TRUSTPILOT_URL: "https://de.trustpilot.com/review/vectobeat.uplytech.de" }).map((place) => place.name), ["Trustpilot"])
})

test("nothing of these services is loaded into the page", () => {
  assert.doesNotMatch(buildContentSecurityPolicy({}), /trustpilot|gridinsoft|top\.gg/)
  assert.doesNotMatch(readFileSync(path.join(__dirname, "../components/site/trust-links.tsx"), "utf8"), /<(script|iframe|img|Image|Script)\b/)
})
