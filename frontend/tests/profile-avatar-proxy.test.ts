/**
 * Review H4: public profiles show the avatar through our server, so visitors
 * do not contact cdn.discordapp.com. The proxy is not open: only the stored
 * Discord avatar URL passes, with size and type limits. Fake fetch, no network.
 */
import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import {
  MAX_AVATAR_BYTES,
  readLimited,
  sniffImageType,
  clearAvatarCache,
  fetchDiscordAvatar,
  normalizeDiscordAvatarUrl,
  profileAvatarPath,
} from "@/lib/avatar-proxy"
import { createProfileAvatarHandler } from "@/app/api/profile/[slug]/avatar/route"
import { getPublicProfileAvatarSource } from "@/lib/profile-avatar-source"
import { createFakePrisma } from "./fake-prisma"
import { privacy } from "@/lib/legal/privacy"
import { documentText } from "@/lib/legal/types"

const AVATAR = "https://cdn.discordapp.com/avatars/123456789012345678/abcdef0123456789.png?size=1024"
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])

const fakeFetch = (options: { type?: string; body?: Uint8Array; length?: number; ok?: boolean } = {}) => {
  const calls: Array<{ url: string; init?: Record<string, unknown> }> = []
  const impl = async (url: string, init?: Record<string, unknown>) => {
    calls.push({ url, init })
    const body = options.body ?? PNG
    return {
      ok: options.ok ?? true,
      status: options.ok === false ? 404 : 200,
      headers: {
        get: (name: string) => {
          if (name === "content-type") return options.type ?? "image/png"
          if (name === "content-length") return String(options.length ?? body.byteLength)
          return null
        },
      },
      arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) as ArrayBuffer,
    }
  }
  return { impl, calls }
}

test.beforeEach(() => clearAvatarCache())

test("only cdn.discordapp.com avatar paths pass", () => {
  assert.equal(
    normalizeDiscordAvatarUrl(AVATAR),
    "https://cdn.discordapp.com/avatars/123456789012345678/abcdef0123456789.png?size=128",
  )
  assert.ok(normalizeDiscordAvatarUrl("https://cdn.discordapp.com/embed/avatars/3.png"))
  for (const bad of [
    "http://cdn.discordapp.com/avatars/1/a.png",
    "https://cdn.discordapp.com.evil.test/avatars/1/a.png",
    "https://evil.test/avatars/1/a.png",
    "https://user:pw@cdn.discordapp.com/avatars/1/a.png",
    "https://cdn.discordapp.com:8443/avatars/1/a.png",
    "https://cdn.discordapp.com/attachments/1/a.png",
    "https://cdn.discordapp.com/avatars/../attachments/a.png",
    "https://images.discordapp.net/avatars/1/a.png",
    "http://127.0.0.1/avatars/1/a.png",
    "",
    null,
    42,
  ]) {
    assert.equal(normalizeDiscordAvatarUrl(bad), null, String(bad))
  }
})

test("fetch refuses redirects, wrong types and oversized images, and caches hits", async () => {
  const ok = fakeFetch()
  const image = await fetchDiscordAvatar(AVATAR, ok.impl as never, 1000)
  assert.ok(image)
  assert.equal(image!.contentType, "image/png")
  assert.equal(ok.calls[0].init?.redirect, "error")
  await fetchDiscordAvatar(AVATAR, ok.impl as never, 2000)
  assert.equal(ok.calls.length, 1, "second call comes from the cache")

  clearAvatarCache()
  assert.equal(await fetchDiscordAvatar(AVATAR, fakeFetch({ type: "text/html" }).impl as never), null)
  assert.equal(await fetchDiscordAvatar(AVATAR, fakeFetch({ type: "image/svg+xml" }).impl as never), null)
  assert.equal(await fetchDiscordAvatar(AVATAR, fakeFetch({ length: MAX_AVATAR_BYTES + 1 }).impl as never), null)
  assert.equal(
    await fetchDiscordAvatar(AVATAR, fakeFetch({ body: new Uint8Array(MAX_AVATAR_BYTES + 1), length: 0 }).impl as never),
    null,
  )
  assert.equal(await fetchDiscordAvatar(AVATAR, fakeFetch({ ok: false }).impl as never), null)
  const never = fakeFetch()
  assert.equal(await fetchDiscordAvatar("https://evil.test/avatars/1/a.png", never.impl as never), null)
  assert.equal(never.calls.length, 0, "a foreign host is never requested")
})

test("route serves the stored avatar of a public profile and 404 for private ones", async () => {
  const fake = fakeFetch()
  const profiles: Record<string, unknown> = {
    alice: { handle: "alice", avatarUrl: AVATAR },
    hidden: { restricted: true },
    evil: { handle: "evil", avatarUrl: "https://evil.test/avatars/1/a.png" },
  }
  const GET = createProfileAvatarHandler({
    loadProfile: (async (slug: string) => profiles[slug] ?? null) as never,
    fetchImpl: fake.impl as never,
  })
  const call = (slug: string) => GET(new Request(`https://vectobeat.test/api/profile/${slug}/avatar`), { params: Promise.resolve({ slug }) })

  const res = await call("alice")
  assert.equal(res.status, 200)
  assert.equal(res.headers.get("content-type"), "image/png")
  // Security S3: no shared caches, short browser cache, so a profile set to private disappears quickly.
  assert.equal(res.headers.get("cache-control"), "private, max-age=300")
  assert.equal(res.headers.get("x-content-type-options"), "nosniff")
  assert.deepEqual(new Uint8Array(await res.arrayBuffer()), PNG)

  for (const slug of ["hidden", "missing", "evil"]) {
    assert.equal((await call(slug)).status, 404, slug)
  }
  assert.equal(fake.calls.length, 1, "only the public Discord avatar was fetched")
})

test("the public profile page and its metadata no longer point visitors at the Discord CDN", () => {
  const dir = path.join(__dirname, "..", "app", "profile", "[slug]")
  const page = fs.readFileSync(path.join(dir, "page.tsx"), "utf8")
  const metadata = fs.readFileSync(path.join(dir, "metadata.ts"), "utf8")
  assert.match(page, /src=\{profileAvatarPath\(profile\.handle\)\}/)
  assert.doesNotMatch(page, /src=\{profile\.avatarUrl\}/)
  assert.doesNotMatch(page, /image: profile\.avatarUrl \|\|/)
  assert.doesNotMatch(metadata, /url: profile\.avatarUrl/)
  assert.equal(profileAvatarPath("a b"), "/api/profile/a%20b/avatar")
})

test("privacy policy describes the server-side avatar fetch (DE/EN)", () => {
  assert.match(documentText(privacy.de), /Auf öffentlichen Profilseiten lädt Ihr Browser das Profilbild von unserem Server/)
  assert.match(documentText(privacy.en), /On public profile pages your browser loads the avatar from our server/)
})

test("security S1: the avatar lookup reads only visibility and avatar URL and writes nothing", async () => {
  const tables = {
    userProfileSetting: [{ id: "s1", discordId: "111", handle: "alice" }],
    userProfile: [
      { id: "p1", discordId: "111", username: "alice", avatarUrl: AVATAR },
      { id: "p2", discordId: "222", username: "bob", avatarUrl: AVATAR },
      { id: "p3", discordId: "333", username: "carol", avatarUrl: AVATAR },
    ],
    userPrivacy: [
      { id: "v1", discordId: "111", profilePublic: true },
      { id: "v2", discordId: "222", profilePublic: false },
    ],
  }
  const before = JSON.stringify(tables)
  const db = createFakePrisma(tables)
  assert.deepEqual(await getPublicProfileAvatarSource("alice", db), { avatarUrl: AVATAR })
  assert.deepEqual(await getPublicProfileAvatarSource("bob", db), { restricted: true })
  assert.deepEqual(await getPublicProfileAvatarSource("carol", db), { restricted: true }, "no privacy row means private")
  assert.equal(await getPublicProfileAvatarSource("nobody", db), null)
  assert.equal(JSON.stringify(tables), before, "no row was created or changed")
  const route = fs.readFileSync(path.join(__dirname, "..", "app", "api", "profile", "[slug]", "avatar", "route.ts"), "utf8")
  assert.doesNotMatch(route, /getPublicProfileBySlug/)
})

test("security S2: the size limit applies while streaming, also without Content-Length", async () => {
  const chunk = new Uint8Array(64 * 1024)
  let reads = 0
  let cancelled = false
  const endless = {
    arrayBuffer: async () => {
      throw new Error("must not buffer the whole body")
    },
    body: {
      getReader: () => ({
        read: async () => {
          reads += 1
          return { done: false, value: chunk }
        },
        cancel: async () => {
          cancelled = true
        },
      }),
    },
  }
  assert.equal(await readLimited(endless, MAX_AVATAR_BYTES), null)
  assert.ok(cancelled, "the stream was cancelled")
  assert.equal(reads, MAX_AVATAR_BYTES / chunk.byteLength + 1, "stopped right after the limit")

  let served = false
  const small = {
    arrayBuffer: async () => new ArrayBuffer(0),
    body: {
      getReader: () => ({
        read: async () => (served ? { done: true } : ((served = true), { done: false, value: PNG })),
        cancel: async () => undefined,
      }),
    },
  }
  assert.deepEqual(await readLimited(small, MAX_AVATAR_BYTES), PNG)
})

test("security S4: the file signature must match the declared image type", async () => {
  assert.equal(sniffImageType(PNG), "image/png")
  assert.equal(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg")
  assert.equal(sniffImageType(new TextEncoder().encode("GIF89a....")), "image/gif")
  assert.equal(sniffImageType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ")), "image/webp")
  assert.equal(sniffImageType(new TextEncoder().encode("<html><script>")), null)

  const html = new TextEncoder().encode("<html><script>alert(1)</script></html>")
  assert.equal(await fetchDiscordAvatar(AVATAR, fakeFetch({ body: html }).impl as never), null, "HTML labelled image/png")
  clearAvatarCache()
  assert.equal(await fetchDiscordAvatar(AVATAR, fakeFetch({ type: "image/jpeg" }).impl as never), null, "PNG labelled image/jpeg")
})

test("review N1: an early refusal cancels the response body", async () => {
  const run = async (status: number, type: string | null, length: string | null) => {
    clearAvatarCache()
    let cancelled = false
    const result = await fetchDiscordAvatar(
      AVATAR,
      (async () => ({
        ok: status === 200,
        status,
        headers: { get: (name: string) => (name === "content-type" ? type : name === "content-length" ? length : null) },
        arrayBuffer: async () => new ArrayBuffer(0),
        body: {
          getReader: () => ({ read: async () => ({ done: true }), cancel: async () => undefined }),
          cancel: async () => {
            cancelled = true
          },
        },
      })) as never,
    )
    assert.equal(result, null)
    return cancelled
  }
  assert.equal(await run(404, null, null), true, "not ok")
  assert.equal(await run(200, "text/html", null), true, "wrong type")
  assert.equal(await run(200, "image/png", String(MAX_AVATAR_BYTES + 1)), true, "declared too large")
})
