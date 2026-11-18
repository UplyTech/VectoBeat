import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { ConsentGatedInsights, dropWithoutConsent } from "@/components/consent-gated-insights"

const globalWithWindow = globalThis as unknown as { window?: { __vectobeatConsent?: { analytics: boolean } } }

const withConsent = (analytics: boolean | null, run: () => void) => {
  const previous = globalWithWindow.window
  globalWithWindow.window = analytics === null ? {} : { __vectobeatConsent: { analytics } }
  try {
    run()
  } finally {
    if (previous === undefined) delete globalWithWindow.window
    else globalWithWindow.window = previous
  }
}

test("nothing is rendered before consent", () => {
  assert.equal(renderToStaticMarkup(createElement(ConsentGatedInsights)), "")
})

test("events are dropped without consent and after a revocation", () => {
  const event = { type: "pageview", url: "https://vectobeat.example/" }
  withConsent(null, () => assert.equal(dropWithoutConsent(event), null))
  withConsent(false, () => assert.equal(dropWithoutConsent(event), null))
  withConsent(true, () => assert.equal(dropWithoutConsent(event), event))
})

test("the layout no longer mounts Vercel Analytics or Speed Insights directly", () => {
  const layout = fs.readFileSync(path.resolve(__dirname, "..", "app", "layout.tsx"), "utf8")
  assert.doesNotMatch(layout, /@vercel\/analytics|@vercel\/speed-insights/)
  assert.match(layout, /<ConsentGatedInsights \/>/)
})
