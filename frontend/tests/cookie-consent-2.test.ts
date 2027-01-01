import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createPrivacyHandlers } from "@/app/api/account/privacy/route"
import { PrivacyNotSavedError, updateUserPrivacy } from "@/lib/db"
import { sourceOf } from "./sources"
import { iso, T0 } from "./support/cookie-consent"

test("privacy PUT reports an error when the decision was not stored", async () => {
  const { PUT } = createPrivacyHandlers({
    verifyUser: async () => ({ valid: true, token: "t", sessionHash: "h", user: null }),
    savePrivacy: async () => {
      throw new PrivacyNotSavedError("write failed")
    },
  })
  const res = await PUT(
    new NextRequest(new Request("https://vectobeat.test/api/account/privacy", {
      method: "PUT",
      headers: { authorization: "Bearer t", "content-type": "application/json" },
      body: JSON.stringify({ discordId: "u1", analyticsOptIn: false }),
    })),
  )
  assert.equal(res.status, 503)
  const body = await res.json()
  assert.equal(body.saved, false)
  assert.equal(body.analyticsOptIn, undefined, "no values that look saved")
})

test("updateUserPrivacy throws instead of pretending to have saved", async () => {
  const previous = process.env.DATABASE_URL
  delete process.env.DATABASE_URL
  try {
    await assert.rejects(updateUserPrivacy("u1", { analyticsOptIn: false }), PrivacyNotSavedError)
  } finally {
    if (previous !== undefined) process.env.DATABASE_URL = previous
  }
})

test("review M2: banner texts exist in German and English and the button names match the privacy policy", async () => {
  const { COOKIE_BANNER_COPY } = await import("@/lib/cookie-banner-copy")
  const { privacy } = await import("@/lib/legal/privacy")
  const { documentText } = await import("@/lib/legal/types")
  assert.deepEqual(Object.keys(COOKIE_BANNER_COPY.de).sort(), Object.keys(COOKIE_BANNER_COPY.en).sort())
  assert.equal(COOKIE_BANNER_COPY.de.accept, "Akzeptieren")
  assert.equal(COOKIE_BANNER_COPY.de.decline, "Ablehnen")
  assert.equal(COOKIE_BANNER_COPY.en.accept, "Accept")
  assert.match(documentText(privacy.de), new RegExp(`im Banner „${COOKIE_BANNER_COPY.de.accept}“`))
  assert.match(documentText(privacy.en), new RegExp(`"${COOKIE_BANNER_COPY.en.accept}" in the banner`))
  for (const text of Object.values(COOKIE_BANNER_COPY.de)) {
    assert.doesNotMatch(text, /\bSie\b|\bIhre?\b/, "panel copy uses du")
  }
  for (const lang of ["de", "en"] as const) {
    const all = Object.values(COOKIE_BANNER_COPY[lang]).join(" ")
    assert.doesNotMatch(all, /anonymi[sz]ed|anonym\b|load balancing|Trust Center/i, `${lang}: no overstated claims`)
  }
})

test("review M2: decline and accept look the same", async () => {
  const fs = await import("node:fs")
  const path = await import("node:path")
  const source = sourceOf("components", "cookie-banner.tsx")
  const buttons = source.match(/<button[^>]*onClick=\{handle(DeclineAll|AcceptAll)\}[^>]*>/g) ?? []
  assert.equal(buttons.length, 2)
  const classes = buttons.map((tag) => tag.match(/className=\{?"?([^}"]+)/)?.[1])
  assert.equal(new Set(classes).size, 1, "same class for both buttons")
  assert.match(source, /text\(COOKIE_BANNER_COPY\)/)
})

test("review M5: no partner data sharing switch, the opt-in is not called anonymous, the flag cannot be set", async () => {
  const fs = await import("node:fs")
  const path = await import("node:path")
  const page = sourceOf("app", "account", "page.tsx")
  assert.doesNotMatch(page, /Share anonymized stats with partners|handlePrivacyToggle\("dataSharing"/)
  assert.doesNotMatch(page, /anonymous data/)
  let saved: Record<string, unknown> | null = null
  const { PUT } = createPrivacyHandlers({
    verifyUser: async () => ({ valid: true, token: "t", sessionHash: "h", user: null }),
    savePrivacy: async (_id: string, updates: Record<string, unknown>) => {
      saved = updates
      return { profilePublic: false, searchVisibility: true, analyticsOptIn: false, updatedAt: iso(T0) }
    },
  } as never)
  const res = await PUT(
    new NextRequest(new Request("https://vectobeat.test/api/account/privacy", {
      method: "PUT",
      headers: { authorization: "Bearer t", "content-type": "application/json" },
      body: JSON.stringify({ discordId: "u1", dataSharing: true, analyticsOptIn: true }),
    })),
  )
  assert.equal(res.status, 200)
  assert.deepEqual(saved, { analyticsOptIn: true })
})

test("security S10: dataSharing is neither written, read nor shown any more; old values are reset", async () => {
  const fs = await import("node:fs")
  const path = await import("node:path")
  const root = path.join(__dirname, "..")
  for (const file of ["lib/db.ts", "app/api/account/export/route.ts", "app/control-panel/admin/page.tsx", "app/account/page.tsx", "app/api/account/privacy/route.ts"]) {
    const source = fs.readFileSync(path.join(root, file), "utf8").replace(/\/\/.*$/gm, "")
    assert.doesNotMatch(source, /dataSharing/, file)
  }
  const migration = fs.readFileSync(path.join(root, "prisma", "history", "20261119180000_reset-data-sharing", "migration.sql"), "utf8")
  assert.match(migration, /UPDATE `user_privacy` SET `data_sharing` = false/)
})
