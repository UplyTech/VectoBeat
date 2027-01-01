import test from "node:test"
import assert from "node:assert/strict"
import { resetPortalConfigurationCache } from "./support/payments-gate"

test("review N7a: an existing restricted portal configuration is reused, not created again", async () => {
  const { portalConfigurationFor, RESTRICTED_PORTAL_VERSION } = await import("@/lib/payments")
  const created: unknown[] = []
  const client = {
    billingPortal: {
      configurations: {
        list: async () => ({
          data: [
            { id: "bpc_old", metadata: { vectobeat: "payments_disabled" } as Record<string, string> },
            { id: "bpc_current", metadata: { vectobeat: "payments_disabled", version: RESTRICTED_PORTAL_VERSION } },
          ],
        }),
        create: async (params: unknown) => {
          created.push(params)
          return { id: "bpc_new" }
        },
      },
    },
  }
  resetPortalConfigurationCache()
  assert.deepEqual(await portalConfigurationFor(client, {}), { configuration: "bpc_current" })
  resetPortalConfigurationCache()
  assert.deepEqual(await portalConfigurationFor(client, {}), { configuration: "bpc_current" }, "after a restart as well")
  assert.equal(created.length, 0)
  resetPortalConfigurationCache()
  const empty = { billingPortal: { configurations: { ...client.billingPortal.configurations, list: async () => ({ data: [] }) } } }
  assert.deepEqual(await portalConfigurationFor(empty, {}), { configuration: "bpc_new" })
  assert.equal(created.length, 1)
})
