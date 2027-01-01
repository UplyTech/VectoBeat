import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createFakePrisma } from "./fake-prisma"
import { deleteUserAccount } from "@/lib/account-deletion"
import { createAccountDeleteHandler } from "@/app/api/account/delete/route"
import { DISCORD_REVOKE_URL, revokeDiscordToken } from "@/lib/discord-revoke"
import { ME, seed } from "./support/account-deletion"

test("security S6: deletion only as same-origin JSON", async () => {
  const removed: string[] = []
  const handler = createAccountDeleteHandler({
    guard: (async () => ({ ok: true, discordId: ME, user: null, sessionHash: "hash", twoFactorPending: false })) as never,
    forgetMusic: async () => true,
    remove: (async (id: string) => {
      removed.push(id)
      return { ok: true, deleted: {} }
    }) as never,
  })
  const send = (headers: Record<string, string>) =>
    handler(
      new NextRequest(
        new Request("https://vectobeat.test/api/account/delete", {
          method: "POST",
          headers,
          body: JSON.stringify({ discordId: ME, confirmation: "DELETE" }),
        }),
      ),
    )
  const json = { "content-type": "application/json" }

  assert.equal((await send({ ...json, "sec-fetch-site": "same-site" })).status, 403)
  assert.equal((await send({ ...json, "sec-fetch-site": "cross-site" })).status, 403)
  assert.equal((await send({ ...json, origin: "https://evil.uplytech.de" })).status, 403)
  assert.equal((await send({ ...json, origin: "null" })).status, 403)
  assert.equal((await send({ "content-type": "text/plain", "sec-fetch-site": "same-origin" })).status, 415)
  assert.equal((await send({})).status, 415)
  assert.deepEqual(removed, [])

  assert.equal(
    (await send({ ...json, "sec-fetch-site": "same-origin", origin: "https://vectobeat.test", host: "vectobeat.test" })).status,
    200,
  )
  assert.deepEqual(removed, [ME])
})

test("security S7: the running-plan check happens inside the transaction", async () => {
  const tables = seed()
  tables.subscription.push({ id: "sub-live", discordId: ME, status: "trialing" })
  const inner = createFakePrisma(tables) as unknown as {
    subscription: Record<string, unknown>
    $transaction: (fn: (tx: unknown) => Promise<unknown>) => Promise<unknown>
  }
  let insideTransaction = false
  const outer = {
    ...inner,
    subscription: {
      ...inner.subscription,
      count: async () => {
        throw new Error("plan check outside the transaction")
      },
    },
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      insideTransaction = true
      return inner.$transaction(fn)
    },
  }
  const result = await deleteUserAccount(ME, outer as never)
  assert.ok(insideTransaction)
  assert.deepEqual(result, { ok: false, reason: "active_subscription" })
  assert.equal(tables.userProfile.length, 2, "nothing deleted")
})

test("security S8: the Discord token is revoked after the deletion, without real network", async () => {
  const calls: Array<{ url: string; body: string }> = []
  const stubFetch = async (url: string, init: { body: string }) => {
    calls.push({ url, body: init.body })
    return { ok: true }
  }
  assert.equal(await revokeDiscordToken("tok-123", stubFetch as never, { clientId: "cid", clientSecret: "sec" }), true)
  assert.equal(calls[0].url, DISCORD_REVOKE_URL)
  const form = new URLSearchParams(calls[0].body)
  assert.equal(form.get("token"), "tok-123")
  assert.equal(form.get("token_type_hint"), "access_token")
  assert.equal(form.get("client_id"), "cid")
  assert.equal(await revokeDiscordToken(null, stubFetch as never, { clientId: "cid", clientSecret: "sec" }), false)
  assert.equal(await revokeDiscordToken("t", stubFetch as never, { clientId: "cid", clientSecret: "" }), false)
  // The global fetch of this file throws: a failure must not break anything.
  assert.equal(await revokeDiscordToken("t", undefined, { clientId: "cid", clientSecret: "sec" }), false)

  const revoked: Array<string | null> = []
  const order: string[] = []
  const handler = createAccountDeleteHandler({
    guard: (async () => ({ ok: true, discordId: ME, user: null, sessionHash: "hash", twoFactorPending: false })) as never,
    remove: (async () => {
      order.push("delete")
      return { ok: true, deleted: {} }
    }) as never,
    revokeToken: async (token) => {
      order.push("revoke")
      revoked.push(token)
      return false
    },
  })
  const res = await handler(
    new NextRequest(
      new Request("https://vectobeat.test/api/account/delete", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer session-tok" },
        body: JSON.stringify({ discordId: ME, confirmation: "DELETE" }),
      }),
    ),
  )
  assert.equal(res.status, 200, "a failed revocation does not undo or block the deletion")
  assert.deepEqual(order, ["delete", "revoke"])
  assert.deepEqual(revoked, ["session-tok"])
})

test("security S9: newsletter sign-ups under the Discord email are deleted too", async () => {
  const tables = seed()
  tables.userProfile[0] = { ...tables.userProfile[0], encryptedPayload: "x", iv: "y", authTag: "z" }
  tables.newsletterSubscriber.push({ id: "n3", email: "discord@example.test" })
  const seen: unknown[] = []
  const result = await deleteUserAccount(ME, createFakePrisma(tables), (record) => {
    seen.push(record)
    return " Discord@Example.test "
  })
  assert.equal(result.ok, true)
  assert.deepEqual(tables.newsletterSubscriber.map((row) => row.id), ["n2"])
  assert.equal((seen[0] as { encryptedPayload: string }).encryptedPayload, "x", "read before the profile was deleted")
})
