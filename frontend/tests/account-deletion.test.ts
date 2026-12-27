/**
 * Review M4: account deletion works, needs a typed confirmation, keeps only
 * what the privacy policy names, and refuses while a paid plan runs.
 * In-memory database, no network.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest, NextResponse } from "next/server"
import { createFakePrisma, type Row } from "./fake-prisma"
import { DELETED_AUTHOR_NAME, deleteUserAccount } from "@/lib/account-deletion"
import { createAccountDeleteHandler } from "@/app/api/account/delete/route"
import { DISCORD_REVOKE_URL, revokeDiscordToken } from "@/lib/discord-revoke"
import { privacy } from "@/lib/legal/privacy"
import { documentText } from "@/lib/legal/types"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

const ME = "111111111111111111"
const OTHER = "222222222222222222"

const seed = (): Record<string, Row[]> => ({
  userProfile: [{ id: "p1", discordId: ME }, { id: "p2", discordId: OTHER }],
  userContact: [{ id: "c1", discordId: ME, email: "Me@Example.test" }],
  userSession: [{ id: "s1", discordId: ME }, { id: "s2", discordId: OTHER }],
  userLoginEvent: [{ id: "l1", discordId: ME }],
  userSecurity: [{ id: "sec1", discordId: ME }],
  userLinkedAccount: [{ id: "la1", discordId: ME }],
  blogComment: [{ id: "bc1", authorId: ME }, { id: "bc2", authorId: OTHER }],
  forumPost: [
    { id: "fp1", authorId: ME, threadId: "ft1", visibility: "public", createdAt: new Date(0) },
    { id: "fp2", authorId: OTHER, threadId: "ft1", visibility: "public", createdAt: new Date(60_000) },
    { id: "fp3", authorId: ME, threadId: "ft2", visibility: "public", createdAt: new Date(0) },
  ],
  forumThread: [{ id: "ft1", authorId: ME, authorName: "me", createdAt: new Date(0) }, { id: "ft2", authorId: ME, authorName: "me", createdAt: new Date(0) }],
  communityMember: [{ discordId: ME }],
  profileDesign: [{ discordId: ME }],
  pointBooking: [{ discordId: ME, amount: 5 }, { discordId: OTHER, amount: 5 }],
  achievementUnlock: [{ subject: "person", subjectId: ME }, { subject: "server", subjectId: "9" }],
  friendship: [{ personA: ME, personB: OTHER }],
  review: [{ discordId: ME }],
  idea: [{ id: "i1", authorId: ME, authorName: "me", votes: 2 }, { id: "i2", authorId: ME, authorName: "me", votes: 1 }],
  ideaVote: [{ ideaId: "i1", voterId: ME }, { ideaId: "i1", voterId: OTHER }, { ideaId: "i2", voterId: ME }],
  communityReport: [{ id: "r1", reporterId: ME }],
  newsletterSubscriber: [{ id: "n1", email: "me@example.test" }, { id: "n2", email: "other@example.test" }],
  subscription: [{ id: "sub-old", discordId: ME, status: "canceled" }],
  contactMessage: [{ id: "t1", email: "me@example.test" }],
  userInfraction: [{ id: "i1", discordId: ME }],
})

test("deletes or anonymises the account's personal data and keeps what the policy names", async () => {
  const tables = seed()
  const result = await deleteUserAccount(ME, createFakePrisma(tables))
  assert.equal(result.ok, true)
  for (const model of ["userProfile", "userSession"]) {
    assert.deepEqual(tables[model].map((row) => row.discordId), [OTHER], model)
  }
  for (const model of ["userContact", "userLoginEvent", "userSecurity", "userLinkedAccount"]) {
    assert.equal(tables[model].length, 0, model)
  }
  assert.deepEqual(tables.blogComment.map((row) => row.id), ["bc2"])
  assert.deepEqual(tables.forumPost.map((row) => row.id), ["fp2"])
  // A thread without answers from others goes, the other one stays without the name.
  assert.deepEqual(tables.forumThread, [{ id: "ft1", authorId: null, authorName: DELETED_AUTHOR_NAME, createdAt: new Date(0), replies: 2 }])
  for (const model of ["communityMember", "profileDesign", "friendship", "review"]) assert.equal(tables[model].length, 0, model)
  assert.deepEqual([tables.pointBooking.length, tables.achievementUnlock.map((row) => row.subject)], [1, ["server"]])
  assert.deepEqual(tables.idea, [{ id: "i1", authorId: null, authorName: null, votes: 1 }])
  assert.doesNotMatch(JSON.stringify([tables.ideaVote, tables.communityReport]), new RegExp(ME))
  assert.deepEqual(tables.newsletterSubscriber.map((row) => row.id), ["n2"])
  // Kept until their own periods (privacy policy § 17).
  assert.equal(tables.subscription.length, 1)
  assert.equal(tables.contactMessage.length, 1)
  assert.equal(tables.userInfraction.length, 1)
})

test("a running paid plan blocks the deletion and nothing is deleted", async () => {
  const tables = seed()
  tables.subscription.push({ id: "sub-live", discordId: ME, status: "active" })
  const result = await deleteUserAccount(ME, createFakePrisma(tables))
  assert.deepEqual(result, { ok: false, reason: "active_subscription" })
  assert.equal(tables.userProfile.length, 2)
})

const request = (body: unknown) =>
  new NextRequest(
    new Request("https://vectobeat.test/api/account/delete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  )

test("route: only the signed-in owner, only with the typed confirmation; cookies are cleared", async () => {
  const removed: string[] = []
  const handler = createAccountDeleteHandler({
    guard: (async (_req: NextRequest, id: unknown) =>
      id === ME
        ? { ok: true, discordId: ME, user: null, sessionHash: "hash", twoFactorPending: false }
        : { ok: false, response: NextResponse.json({ error: "unauthorized" }, { status: 401 }) }) as never,
    forgetMusic: async () => true,
    remove: (async (id: string) => {
      removed.push(id)
      return { ok: true, deleted: {} }
    }) as never,
  })

  assert.equal((await handler(request({ discordId: OTHER, confirmation: "DELETE" }))).status, 401)
  assert.equal((await handler(request({ discordId: ME }))).status, 400)
  assert.equal((await handler(request({ discordId: ME, confirmation: "delete" }))).status, 400)
  assert.deepEqual(removed, [])

  const res = await handler(request({ discordId: ME, confirmation: "DELETE" }))
  assert.equal(res.status, 200)
  assert.deepEqual(removed, [ME])
  const cookies = res.headers.getSetCookie().join("\n")
  assert.match(cookies, /discord_token=;/)
})

test("route: running plan answers 409", async () => {
  const handler = createAccountDeleteHandler({
    guard: (async () => ({ ok: true, discordId: ME, user: null, sessionHash: "hash", twoFactorPending: false })) as never,
    remove: (async () => ({ ok: false, reason: "active_subscription" })) as never,
  })
  const res = await handler(request({ discordId: ME, confirmation: "DELETE" }))
  assert.equal(res.status, 409)
})

test("privacy policy describes self-service deletion and what stays (DE/EN)", () => {
  assert.match(documentText(privacy.de), /Ihr Konto können Sie dort auch selbst löschen/)
  assert.match(documentText(privacy.de), /Aufbewahrt bleiben nur Vertragsdaten und Rechnungen/)
  assert.match(documentText(privacy.en), /You can also delete your account there yourself/)
  assert.match(documentText(privacy.de), /Newsletter-Anmeldungen unter Ihrer Kontakt- oder Discord-E-Mail-Adresse/)
})

test("security S5: the user key cannot delete, nor can a session with an open 2FA challenge", async () => {
  const removed: string[] = []
  const remove = (async (id: string) => {
    removed.push(id)
    return { ok: true, deleted: {} }
  }) as never

  // User key: valid for the account, but no browser session behind it.
  const viaKey = createAccountDeleteHandler({
    guard: (async () => ({ ok: true, discordId: ME, user: null, sessionHash: null, twoFactorPending: false })) as never,
    remove,
  })
  const keyRes = await viaKey(request({ discordId: ME, confirmation: "DELETE" }))
  assert.equal(keyRes.status, 401)
  assert.deepEqual(await keyRes.json(), { error: "session_required" })

  // Real requireUser: a pending 2FA session is refused before anything happens.
  const auth = require("@/lib/auth") as Record<string, unknown>
  const original = auth.verifyRequestForUser
  const seen: unknown[] = []
  auth.verifyRequestForUser = async (_req: unknown, _id: unknown, _deps: unknown, options: unknown) => {
    seen.push(options)
    return { valid: false, twoFactorPending: true }
  }
  try {
    const res = await createAccountDeleteHandler({ remove })(request({ discordId: ME, confirmation: "DELETE" }))
    assert.equal(res.status, 401)
    assert.deepEqual(await res.json(), { error: "two_factor_required" })
    assert.deepEqual(seen, [{ allowTwoFactorPending: undefined }])
  } finally {
    auth.verifyRequestForUser = original
  }
  assert.deepEqual(removed, [])
})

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

test("review N2: the deletion transaction runs as Serializable, so the plan check locks", async () => {
  const tables = seed()
  const inner = createFakePrisma(tables) as unknown as {
    $transaction: (fn: (tx: unknown) => Promise<unknown>, options?: unknown) => Promise<unknown>
  }
  const seen: unknown[] = []
  const client = {
    ...inner,
    $transaction: async (fn: (tx: unknown) => Promise<unknown>, options?: unknown) => {
      seen.push(options)
      return inner.$transaction(fn)
    },
  }
  const result = await deleteUserAccount(ME, client as never)
  assert.equal(result.ok, true)
  assert.deepEqual(seen, [{ isolationLevel: "Serializable" }])
})
