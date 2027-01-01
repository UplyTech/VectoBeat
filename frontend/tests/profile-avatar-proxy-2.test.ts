import test from "node:test"
import assert from "node:assert/strict"
import { MAX_AVATAR_BYTES, readLimited, sniffImageType, clearAvatarCache, fetchDiscordAvatar } from "@/lib/avatar-proxy"
import { PNG, AVATAR, fakeFetch } from "./support/profile-avatar-proxy"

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
