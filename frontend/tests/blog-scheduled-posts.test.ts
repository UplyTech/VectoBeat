/**
 * R6-9: a scheduled (not yet published) blog post is not readable by its id
 * or slug, except for staff. The database is an in-memory stand-in; the
 * network is blocked.
 */
import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { createFakePrisma, type Row } from "./fake-prisma"

globalThis.fetch = (async () => {
  throw new Error("network access is disabled in this test")
}) as typeof fetch

/* eslint-disable @typescript-eslint/no-require-imports */
const prismaModule = require("@/lib/prisma") as Record<string, unknown>
const db = require("@/lib/db") as typeof import("@/lib/db") & Record<string, unknown>
const { hashSessionToken } = require("@/lib/session") as typeof import("@/lib/session")
const blogRoute = require("@/app/api/blog/[id]/route") as typeof import("@/app/api/blog/[id]/route")
/* eslint-enable @typescript-eslint/no-require-imports */

const STAFF = "222222222222222222"
const MEMBER = "333333333333333333"
const now = Date.now()
const post = (slug: string, publishedAt: Date): Row => ({
  id: `id-${slug}`,
  slug,
  title: slug,
  excerpt: null,
  content: "text",
  author: "team",
  category: "news",
  readTime: null,
  views: 0,
  featured: false,
  image: null,
  publishedAt,
  updatedAt: new Date(now),
})

const tables: Record<string, Row[]> = {}
const fake = createFakePrisma(tables)
const originals: Array<[Record<string, unknown>, string, unknown]> = []
const patch = (target: Record<string, unknown>, name: string, value: unknown) => {
  originals.push([target, name, target[name]])
  target[name] = value
}

test.beforeEach(() => {
  tables.blogPost = [post("live", new Date(now - 60_000)), post("upcoming", new Date(now + 86_400_000))]
  tables.blogReaction = []
  tables.blogComment = []
  tables.userRole = [
    { discordId: STAFF, role: "admin" },
    { discordId: MEMBER, role: "member" },
  ]
  tables.userSession = [
    { id: "s1", discordId: STAFF, sessionHash: hashSessionToken("staff-token"), revokedAt: null, twoFactorPending: false, lastActive: new Date() },
    { id: "s2", discordId: MEMBER, sessionHash: hashSessionToken("member-token"), revokedAt: null, twoFactorPending: false, lastActive: new Date() },
  ]
  patch(prismaModule, "getPrismaClient", () => fake)
  patch(db as Record<string, unknown>, "getStoredUserProfile", async (id: string) => ({ id, username: "u", guilds: [] }))
})
test.afterEach(() => {
  while (originals.length) {
    const [target, name, value] = originals.pop()!
    target[name] = value
  }
})

const get = (slug: string, auth?: { token: string; discordId: string }) =>
  blogRoute.GET(
    new NextRequest(
      new Request(`https://vectobeat.example/api/blog/${slug}${auth ? `?discordId=${auth.discordId}` : ""}`, {
        headers: auth ? { authorization: `Bearer ${auth.token}` } : {},
      }),
    ),
    { params: Promise.resolve({ id: slug }) },
  )

test("a published post is readable by anyone", async () => {
  assert.equal((await get("live")).status, 200)
})

test("a scheduled post is not readable by the public or a member", async () => {
  assert.equal((await get("upcoming")).status, 404)
  assert.equal((await get("id-upcoming")).status, 404)
  assert.equal((await get("upcoming", { token: "member-token", discordId: MEMBER })).status, 404)
  // A claimed staff id without the staff session does not help.
  assert.equal((await get("upcoming", { token: "member-token", discordId: STAFF })).status, 404)
})

test("staff can read a scheduled post", async () => {
  const res = await get("upcoming", { token: "staff-token", discordId: STAFF })
  assert.equal(res.status, 200)
  const body = (await res.json()) as { post: { slug: string } }
  assert.equal(body.post.slug, "upcoming")
})

test("the blog page lookup hides scheduled posts by default", async () => {
  assert.equal(await db.getBlogPostByIdentifier("upcoming"), null)
  assert.equal((await db.getBlogPostByIdentifier("upcoming", { includeScheduled: true }))?.slug, "upcoming")
})
