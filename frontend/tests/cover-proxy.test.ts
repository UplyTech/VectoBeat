import assert from "node:assert/strict"
import test from "node:test"
import { createCoverHandler } from "@/app/cover/route"
import { coverPath } from "@/lib/cover-path"
import { coverUrl, fetchCover } from "@/lib/cover-proxy"

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
const answer = (body: Uint8Array, type = "image/jpeg") => async () => new Response(Buffer.from(body), { headers: { "Content-Type": type } })

test("a cover is asked for on our own site only", () => {
  assert.equal(coverPath("https://i.ytimg.com/vi/a/hq.jpg"), "/cover?u=https%3A%2F%2Fi.ytimg.com%2Fvi%2Fa%2Fhq.jpg")
  assert.equal(coverPath("/art/a.webp"), "/art/a.webp")
  for (const bad of [null, "", "http://i.ytimg.com/a.jpg", "//evil.test/a.jpg", "javascript:alert(1)"]) assert.equal(coverPath(bad), null)
})

test("only covers of the music services are fetched", () => {
  assert.equal(coverUrl("https://i1.sndcdn.com/a-t500x500.jpg#x"), "https://i1.sndcdn.com/a-t500x500.jpg")
  for (const bad of [
    "https://127.0.0.1/a.jpg", "https://i.ytimg.com.evil.test/a.jpg", "https://i.ytimg.com:8443/a.jpg",
    "https://user:pass@i.ytimg.com/a.jpg", "http://i.ytimg.com/a.jpg", "file:///etc/passwd", "nothing", null,
  ]) assert.equal(coverUrl(bad), null, String(bad))
})

test("what says it is a picture has to be one, and redirects are refused", async () => {
  const url = "https://i.ytimg.com/vi/a/hq.jpg"
  let seen: RequestInit | undefined
  const good = await fetchCover(url, (async (_: string, init: RequestInit) => {
    seen = init
    return answer(JPEG)()
  }) as never)
  assert.equal(good?.contentType, "image/jpeg")
  assert.equal(seen?.redirect, "error")
  assert.equal(await fetchCover(url, answer(new TextEncoder().encode("<html>")) as never), null)
  assert.equal(await fetchCover(url, answer(JPEG, "text/html") as never), null)
})

test("other sites cannot use it", async () => {
  const GET = createCoverHandler(async () => ({ body: JPEG, contentType: "image/jpeg" }))
  const ask = (site?: string) => GET(new Request("https://vectobeat.test/cover?u=x", { headers: site ? { "sec-fetch-site": site } : {} }))
  assert.equal((await ask("cross-site")).status, 403)
  const own = await ask("same-origin")
  assert.equal(own.status, 200)
  assert.match(own.headers.get("cache-control")!, /max-age=86400/)
  assert.equal((await createCoverHandler(async () => null)(new Request("https://vectobeat.test/cover"))).status, 404)
})
