import test from "node:test"
import assert from "node:assert/strict"
import { NextRequest } from "next/server"
import { resolveRateLimitIp } from "@/lib/client-ip"
import { proxy } from "@/proxy"

const headers = (values: Record<string, string>) => new Headers(values)

test("uses the entry our proxy appended, not what the client sent", () => {
  // Client sent "1.1.1.1, 2.2.2.2"; Traefik appended the address it saw.
  assert.equal(resolveRateLimitIp(headers({ "x-forwarded-for": "1.1.1.1, 2.2.2.2, 203.0.113.9" }), {}), "203.0.113.9")
  assert.equal(resolveRateLimitIp(headers({ "x-forwarded-for": "203.0.113.9" }), {}), "203.0.113.9")
})

test("TRUSTED_PROXY_HOPS counts own proxies from the end", () => {
  const chain = headers({ "x-forwarded-for": "6.6.6.6, 203.0.113.9, 10.0.0.2" })
  assert.equal(resolveRateLimitIp(chain, { TRUSTED_PROXY_HOPS: "2" }), "203.0.113.9")
  assert.equal(resolveRateLimitIp(chain, { TRUSTED_PROXY_HOPS: "9" }), "6.6.6.6")
  assert.equal(resolveRateLimitIp(chain, { TRUSTED_PROXY_HOPS: "nonsense" }), "10.0.0.2")
})

test("RATE_LIMIT_IP_HEADER takes a header the own proxy overwrites", () => {
  const h = headers({ "x-real-ip": "203.0.113.9", "x-forwarded-for": "6.6.6.6" })
  assert.equal(resolveRateLimitIp(h, { RATE_LIMIT_IP_HEADER: "X-Real-IP" }), "203.0.113.9")
  assert.equal(resolveRateLimitIp(headers({}), { RATE_LIMIT_IP_HEADER: "x-real-ip" }), "unknown")
})

test("rotating a spoofed X-Forwarded-For prefix does not reset the limit", async () => {
  const send = (spoofed: string) =>
    proxy(
      new NextRequest(
        new Request("https://vectobeat.example/api/ping", {
          headers: { "x-forwarded-for": `${spoofed}, 198.51.100.77` },
        }),
      ),
    )
  for (let i = 0; i < 100; i += 1) {
    const res = await send(`10.1.${Math.floor(i / 250)}.${i % 250}`)
    assert.notEqual(res.status, 429, `request ${i + 1} must still pass`)
  }
  const blocked = await send("10.9.9.9")
  assert.equal(blocked.status, 429)
})

test("security review F2: CF-Connecting-IP only when the request came through a Cloudflare edge", () => {
  const env = { TRUST_CLOUDFLARE: "true" }
  // Traefik saw a Cloudflare edge (162.158.0.0/15): the client is CF-Connecting-IP.
  const viaEdge = headers({ "x-forwarded-for": "198.51.100.7, 162.158.10.20", "cf-connecting-ip": "198.51.100.7" })
  assert.equal(resolveRateLimitIp(viaEdge, env), "198.51.100.7")
  const viaEdgeV6 = headers({ "x-forwarded-for": "2606:4700:10::1", "cf-connecting-ip": "2001:db8:1:2::9" })
  assert.equal(resolveRateLimitIp(viaEdgeV6, env), "2001:db8:1:2::9")
  // Direct to Traefik with a forged header: the address Traefik saw counts.
  const direct = headers({ "x-forwarded-for": "203.0.113.9", "cf-connecting-ip": "1.2.3.4" })
  assert.equal(resolveRateLimitIp(direct, env), "203.0.113.9")
  // Without TRUST_CLOUDFLARE the header is never used.
  assert.equal(resolveRateLimitIp(viaEdge, {}), "162.158.10.20")
  // A garbage header from the edge falls back to the edge address.
  assert.equal(resolveRateLimitIp(headers({ "x-forwarded-for": "162.158.10.20", "cf-connecting-ip": "nope" }), env), "162.158.10.20")
})
