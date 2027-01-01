import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { OPEN_CONSENT_EVENT, openConsentSettings, resolveConsentConflict } from "@/lib/consent"
import { createPrivacyHandlers } from "@/app/api/account/privacy/route"
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime"
import Footer from "@/components/footer"
import { CookieBanner } from "@/components/cookie-banner"
import { T0, iso } from "./support/cookie-consent"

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
