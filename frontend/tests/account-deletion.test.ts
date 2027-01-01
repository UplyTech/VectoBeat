/**
 * Review M4: account deletion works, needs a typed confirmation, keeps only
 * what the privacy policy names, and refuses while a paid plan runs.
 * In-memory database, no network.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest, NextResponse } from "next/server"
import { createFakePrisma } from "./fake-prisma"
import { DELETED_AUTHOR_NAME, deleteUserAccount } from "@/lib/account-deletion"
import { createAccountDeleteHandler } from "@/app/api/account/delete/route"
import { privacy } from "@/lib/legal/privacy"
import { documentText } from "@/lib/legal/types"
import { seed, ME, OTHER, request } from "./support/account-deletion"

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
