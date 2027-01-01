import test from "node:test"
import assert from "node:assert/strict"
import { sanitizeDomain, sanitizeUrl, sanitizeEmail, createDomainBrandingHandlers } from "../app/api/control-panel/domain-branding/route"
import { buildRequest, mockAccess, mockSettings, mockSave } from "./support/domain-branding"

test("sanitizeDomain normalizes input correctly", () => {
  // Basic happy paths
  assert.equal(sanitizeDomain("status.living-bots.net"), "status.living-bots.net")
  assert.equal(sanitizeDomain("living-bots.net"), "living-bots.net")
  
  // Protocol stripping
  assert.equal(sanitizeDomain("https://status.living-bots.net"), "status.living-bots.net")
  assert.equal(sanitizeDomain("http://status.living-bots.net"), "status.living-bots.net") // NOSONAR
  
  // Path stripping
  assert.equal(sanitizeDomain("status.living-bots.net/dashboard"), "status.living-bots.net")
  assert.equal(sanitizeDomain("https://living-bots.net/"), "living-bots.net")
  
  // Invalid chars
  assert.equal(sanitizeDomain("status.living bots.net"), "")
  assert.equal(sanitizeDomain("status_living-bots.net"), "") // underscore not allowed in hostnames usually, logic allows a-z0-9.-
  
  // Truncation (basic check)
  const longDomain = "a".repeat(160) + ".com"
  assert.equal(sanitizeDomain(longDomain).length, 150)
})

test("sanitizeUrl enforces https and valid structure", () => {
  assert.equal(sanitizeUrl("https://assets.example.com/logo.png"), "https://assets.example.com/logo.png")
  assert.equal(sanitizeUrl("assets.example.com/logo.png"), "https://assets.example.com/logo.png")
  assert.equal(sanitizeUrl("http://insecure.com/image.jpg"), "http://insecure.com/image.jpg") // NOSONAR
  
  // Invalid URLs
  assert.equal(sanitizeUrl("not a url"), "")
})

test("sanitizeEmail validates format and allowed characters", () => {
  assert.equal(sanitizeEmail("noreply@living-bots.net"), "noreply@living-bots.net")
  assert.equal(sanitizeEmail("support.team@sub.domain.com"), "support.team@sub.domain.com")
  
  // Invalid formats
  assert.equal(sanitizeEmail("noreply"), "")
  assert.equal(sanitizeEmail("@domain.com"), "")
  assert.equal(sanitizeEmail("user@"), "")
  assert.equal(sanitizeEmail("user@domain"), "")
  assert.equal(sanitizeEmail("user@.com"), "")
  assert.equal(sanitizeEmail("user@domain."), "")
  
  // Invalid chars
  assert.equal(sanitizeEmail("user name@domain.com"), "")
})

test("POST enforces authentication", async () => {
  const { POST } = createDomainBrandingHandlers({
    verifyAccess: async () => ({ ok: false, status: 401, code: "unauthorized" }),
  })

  const response = await POST(buildRequest("https://api/test", {
    method: "POST",
    body: JSON.stringify({ guildId: "g1", discordId: "u1" })
  }))

  assert.equal(response.status, 401)
})

test("POST enforces plan requirements", async () => {
  const { POST } = createDomainBrandingHandlers({
    verifyAccess: mockAccess(true, "free"), // Free tier has no apiTokens feature usually
    fetchSettings: mockSettings(),
  })

  const response = await POST(buildRequest("https://api/test", {
    method: "POST",
    body: JSON.stringify({ guildId: "g1", discordId: "u1" })
  }))

  assert.equal(response.status, 403)
  const body = await response.json()
  assert.equal(body.error, "plan_required")
})

test("POST saves valid branding settings", async () => {
  const { POST } = createDomainBrandingHandlers({
    verifyAccess: mockAccess(true, "pro"),
    fetchSettings: mockSettings(),
    saveSettings: mockSave,
  })

  const response = await POST(buildRequest("https://api/test", {
    method: "POST",
    body: JSON.stringify({
      guildId: "g1",
      discordId: "u1",
      customDomain: "docs.living-bots.net",
      assetPackUrl: "https://assets.living-bots.net/pack.zip",
      mailFromAddress: "support@living-bots.net"
    })
  }))

  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.settings.customDomain, "docs.living-bots.net")
  assert.equal(body.settings.customDomainStatus, "pending_dns")
  assert.equal(body.settings.assetPackUrl, "https://assets.living-bots.net/pack.zip")
  assert.equal(body.settings.mailFromAddress, "support@living-bots.net")
})

test("the same domain stays confirmed when something else is saved", async () => {
  const { POST } = createDomainBrandingHandlers({
    verifyAccess: mockAccess(true, "pro"),
    fetchSettings: mockSettings({ customDomain: "status.living-bots.net", customDomainStatus: "verified" }),
    saveSettings: mockSave,
  })
  const save = async (customDomain: string) =>
    (await (await POST(buildRequest("https://api/test", { method: "POST", body: JSON.stringify({ guildId: "g1", discordId: "u1", customDomain, mailFromAddress: "a@living-bots.net" }) }))).json()).settings
  assert.equal((await save("status.living-bots.net")).customDomainStatus, "verified")
  assert.equal((await save("music.living-bots.net")).customDomainStatus, "pending_dns")
})

test("a domain is only confirmed once its entry points to us", async () => {
  for (const lookup of [async () => ["elsewhere.example"], async () => Promise.reject(new Error("ENODATA"))]) {
    const { POST } = createDomainBrandingHandlers({
      verifyAccess: mockAccess(true, "pro"),
      fetchSettings: mockSettings({ customDomain: "status.living-bots.net" }),
      saveSettings: mockSave,
      lookup,
    })
    const response = await POST(buildRequest("https://api/test", { method: "POST", body: JSON.stringify({ guildId: "g1", discordId: "u1", action: "mark_active" }) }))
    assert.equal(response.status, 409)
    assert.deepEqual(await response.json(), { error: "entry_missing" })
  }
})
