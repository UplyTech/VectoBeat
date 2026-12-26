import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { OPEN_CONSENT_EVENT, openConsentSettings, resolveConsentConflict } from "@/lib/consent"
import { createPrivacyHandlers } from "@/app/api/account/privacy/route"
import { PrivacyNotSavedError, updateUserPrivacy } from "@/lib/db"
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime"
import Footer from "@/components/footer"
import { CookieBanner } from "@/components/cookie-banner"

const T0 = Date.parse("2026-11-01T10:00:00.000Z")
const iso = (ms: number) => new Date(ms).toISOString()

test("revocation in the account settings after the last sync wins over the local opt-in", () => {
  const winner = resolveConsentConflict(
    { analytics: true, acceptedAt: T0, serverUpdatedAt: iso(T0) },
    { analytics: false, updatedAt: iso(T0 + 60_000) },
  )
  assert.equal(winner, "server")
})

test("a newer local decision wins over an older server value", () => {
  const winner = resolveConsentConflict(
    { analytics: false, acceptedAt: T0 + 120_000 },
    { analytics: true, updatedAt: iso(T0) },
  )
  assert.equal(winner, "local")
})

test("a newer server value wins when the browser never synced", () => {
  const winner = resolveConsentConflict(
    { analytics: true, acceptedAt: T0 },
    { analytics: false, updatedAt: iso(T0 + 1_000) },
  )
  assert.equal(winner, "server")
})

test("server times are compared with each other when the browser synced before", () => {
  // Browser clock runs far ahead, but the server row has not changed since the sync.
  const winner = resolveConsentConflict(
    { analytics: false, acceptedAt: T0 - 10 * 60_000, serverUpdatedAt: iso(T0) },
    { analytics: true, updatedAt: iso(T0) },
  )
  assert.equal(winner, "local")
})

test("without a server timestamp the local decision stays", () => {
  const winner = resolveConsentConflict({ analytics: true, acceptedAt: T0 }, { analytics: false, updatedAt: null })
  assert.equal(winner, "local")
})

test("openConsentSettings dispatches the event the banner listens for", () => {
  const target = new EventTarget()
  const previous = (globalThis as { document?: unknown }).document
  ;(globalThis as { document?: unknown }).document = target
  let opened = 0
  target.addEventListener(OPEN_CONSENT_EVENT, () => {
    opened += 1
  })
  try {
    openConsentSettings()
  } finally {
    ;(globalThis as { document?: unknown }).document = previous
  }
  assert.equal(opened, 1)
})

test("footer shows the privacy settings control without a session", () => {
  // Server render: no session check has run, so this is the signed-out footer.
  const html = renderToStaticMarkup(createElement(AppRouterContext.Provider, { value: {} as never }, createElement(Footer)))
  // German first (issue #55); the label switches after the language is read.
  assert.match(html, /<button type="button"[^>]*>Datenschutz-Einstellungen<\/button>/)
})

test("banner renders nothing before the stored decision is read", () => {
  // Analytics only starts after the banner applied a stored or new decision.
  assert.equal(renderToStaticMarkup(createElement(CookieBanner)), "")
})

test("privacy GET returns the server timestamp for the banner", async () => {
  const { GET } = createPrivacyHandlers({
    verifyUser: async () => ({ valid: true, token: "t", sessionHash: "h", user: null }),
    fetchPrivacy: async () => ({
      profilePublic: false,
      searchVisibility: true,
      analyticsOptIn: false,
      updatedAt: iso(T0),
    }),
  })
  const res = await GET(
    new NextRequest(new Request("https://vectobeat.test/api/account/privacy?discordId=u1", {
      headers: { authorization: "Bearer t" },
    })),
  )
  const body = await res.json()
  assert.equal(body.updatedAt, iso(T0))
  assert.equal(body.analyticsOptIn, false)
})

test("privacy PUT does not let the client set the timestamp", async () => {
  let saved: Record<string, unknown> | null = null
  const { PUT } = createPrivacyHandlers({
    verifyUser: async () => ({ valid: true, token: "t", sessionHash: "h", user: null }),
    savePrivacy: async (_id, updates) => {
      saved = updates as Record<string, unknown>
      return {
        profilePublic: false,
        searchVisibility: true,
        analyticsOptIn: true,
        updatedAt: iso(T0),
      }
    },
  })
  const res = await PUT(
    new NextRequest(new Request("https://vectobeat.test/api/account/privacy", {
      method: "PUT",
      headers: { authorization: "Bearer t", "content-type": "application/json" },
      body: JSON.stringify({ discordId: "u1", analyticsOptIn: true, updatedAt: "2099-01-01T00:00:00.000Z" }),
    })),
  )
  assert.equal(res.status, 200)
  assert.deepEqual(saved, { analyticsOptIn: true })
})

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
  const source = fs.readFileSync(path.join(__dirname, "..", "components", "cookie-banner.tsx"), "utf8")
  const buttons = source.match(/<button[^>]*onClick=\{handle(DeclineAll|AcceptAll)\}[^>]*>/g) ?? []
  assert.equal(buttons.length, 2)
  const classes = buttons.map((tag) => tag.match(/className=\{?"?([^}"]+)/)?.[1])
  assert.equal(new Set(classes).size, 1, "same class for both buttons")
  assert.match(source, /useText\(\)\(COOKIE_BANNER_COPY\)/)
})

test("review M5: no partner data sharing switch, the opt-in is not called anonymous, the flag cannot be set", async () => {
  const fs = await import("node:fs")
  const path = await import("node:path")
  const page = fs.readFileSync(path.join(__dirname, "..", "app", "account", "page.tsx"), "utf8")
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
  const migration = fs.readFileSync(path.join(root, "prisma", "migrations", "20261119180000_reset-data-sharing", "migration.sql"), "utf8")
  assert.match(migration, /UPDATE `user_privacy` SET `data_sharing` = false/)
})
