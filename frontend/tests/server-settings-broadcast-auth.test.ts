import test from "node:test"
import assert from "node:assert/strict"
import type { NextApiRequest, NextApiResponse } from "next"
import handler from "@/pages/api/server-settings-broadcast"
import { invalidateApiKeyCache } from "@/lib/api-keys"

const call = async (authorization?: string) => {
  const req = { method: "POST", headers: authorization ? { authorization } : {}, body: {} } as unknown as NextApiRequest
  let statusCode = 0
  const res = {
    setHeader: () => res,
    status: (code: number) => {
      statusCode = code
      return res
    },
    json: () => res,
  } as unknown as NextApiResponse
  await handler(req, res)
  return statusCode
}

test("the key from the environment is accepted when no database key exists", async () => {
  process.env.SERVER_SETTINGS_API_KEY = "settings-env-key-test"
  invalidateApiKeyCache()
  try {
    assert.equal(await call(), 401)
    assert.equal(await call("Bearer wrong"), 401)
    // Past the check the empty body is refused as incomplete.
    assert.equal(await call("Bearer settings-env-key-test"), 400)
  } finally {
    delete process.env.SERVER_SETTINGS_API_KEY
    invalidateApiKeyCache()
  }
})

test("without any key nobody gets in", async () => {
  assert.equal(await call("Bearer anything"), 401)
})
