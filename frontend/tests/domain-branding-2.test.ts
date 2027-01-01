import test from "node:test"
import assert from "node:assert/strict"
import { createDomainBrandingHandlers } from "../app/api/control-panel/domain-branding/route"
import { mockAccess, mockSettings, mockSave, buildRequest } from "./support/domain-branding"

test("POST handles mark_active action", async () => {
  const { POST } = createDomainBrandingHandlers({
    lookup: async () => ["cname.vectobeat.uplytech.de"],
    verifyAccess: mockAccess(true, "pro"),
    fetchSettings: mockSettings({ customDomain: "status.living-bots.net" }),
    saveSettings: mockSave,
  })

  const response = await POST(buildRequest("https://api/test", {
    method: "POST",
    body: JSON.stringify({
      guildId: "g1",
      discordId: "u1",
      action: "mark_active"
    })
  }))

  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.settings.customDomainStatus, "verified")
  assert.equal(body.settings.customDomainTlsStatus, "active")
  assert.ok(body.settings.customDomainVerifiedAt)
})

test("POST handles reset action", async () => {
  const { POST } = createDomainBrandingHandlers({
    verifyAccess: mockAccess(true, "pro"),
    fetchSettings: mockSettings({
      customDomain: "status.living-bots.net",
      customDomainStatus: "verified"
    }),
    saveSettings: mockSave,
  })

  const response = await POST(buildRequest("https://api/test", {
    method: "POST",
    body: JSON.stringify({
      guildId: "g1",
      discordId: "u1",
      action: "reset"
    })
  }))

  assert.equal(response.status, 200)
  const body = await response.json()
  assert.equal(body.settings.customDomain, "")
  assert.equal(body.settings.customDomainStatus, "unconfigured")
  assert.equal(body.settings.customDomainDnsRecord, "")
  assert.equal(body.settings.customDomainTlsStatus, "pending")
  assert.equal(body.settings.customDomainVerifiedAt, null)
})
