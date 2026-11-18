import test from "node:test"
import assert from "node:assert/strict"
import { allowedSocketOrigins, isAllowedSocketOrigin } from "@/lib/socket-server"

const prodEnv = {
  NODE_ENV: "production",
  NEXT_PUBLIC_URL: "https://vectobeat.example/",
  VERCEL_URL: "vectobeat-preview.example",
  SOCKET_ALLOWED_ORIGINS: "https://admin.vectobeat.example, https://other.example",
}

test("allowlist is built from the configured own addresses", () => {
  assert.deepEqual(
    [...allowedSocketOrigins(prodEnv)].sort(),
    [
      "https://admin.vectobeat.example",
      "https://other.example",
      "https://vectobeat-preview.example",
      "https://vectobeat.example",
    ],
  )
})

test("own origins are allowed in production", () => {
  assert.equal(isAllowedSocketOrigin("https://vectobeat.example", "internal:3060", prodEnv), true)
  assert.equal(isAllowedSocketOrigin("https://admin.vectobeat.example", "internal:3060", prodEnv), true)
})

test("a foreign page is refused in production", () => {
  assert.equal(isAllowedSocketOrigin("https://evil.example", "vectobeat.example", prodEnv), false)
  assert.equal(isAllowedSocketOrigin("null", "vectobeat.example", prodEnv), false)
})

test("same-site requests to the requested host are allowed (direct IP access)", () => {
  assert.equal(isAllowedSocketOrigin("http://203.0.113.5:3060", "203.0.113.5:3060", prodEnv), true)
})

test("localhost only counts outside production", () => {
  assert.equal(isAllowedSocketOrigin("http://localhost:3050", "vectobeat.example", prodEnv), false)
  assert.equal(
    isAllowedSocketOrigin("http://localhost:3050", "127.0.0.1:3050", { NODE_ENV: "development" }),
    true,
  )
})

test("requests without Origin pass the origin check", () => {
  assert.equal(isAllowedSocketOrigin(undefined, "vectobeat.example", prodEnv), true)
})
