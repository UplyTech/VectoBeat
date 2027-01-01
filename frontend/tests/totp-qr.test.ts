import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { totpQrDataUrl } from "@/lib/totp-qr"
import { sourceOf } from "./sources"

const OTPAUTH = "otpauth://totp/VectoBeat:tester?secret=JBSWY3DPEHPK3PXP&issuer=VectoBeat"

test("the QR code is an inline SVG data URL, built without any network call", () => {
  const originalFetch = globalThis.fetch
  let fetched = false
  globalThis.fetch = (async () => {
    fetched = true
    throw new Error("no network")
  }) as typeof fetch
  try {
    const url = totpQrDataUrl(OTPAUTH)
    assert.ok(url?.startsWith("data:image/svg+xml"), "expected an SVG data URL")
    assert.ok(!url!.includes("JBSWY3DPEHPK3PXP"), "the secret must not appear as plain text in the image source")
    assert.equal(fetched, false)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test("anything that is not an otpauth URI yields no QR code", () => {
  assert.equal(totpQrDataUrl(null), null)
  assert.equal(totpQrDataUrl(""), null)
  assert.equal(totpQrDataUrl("https://example.com"), null)
})

test("the 2FA page and the CSP no longer reference an external QR service", () => {
  const root = path.resolve(__dirname, "..")
  const page = sourceOf("app", "two-factor", "page.tsx")
  assert.doesNotMatch(page, /qrserver|create-qr-code|https?:\/\/[^"`]*qr/i)
  assert.match(page, /totpQrDataUrl\(otpauth\)/)
  const csp = fs.readFileSync(path.join(root, "lib", "csp.mjs"), "utf8")
  assert.doesNotMatch(csp, /qrserver/)
})
