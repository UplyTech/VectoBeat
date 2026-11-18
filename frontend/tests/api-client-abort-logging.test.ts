import test from "node:test"
import assert from "node:assert/strict"
import { apiClient, isTimeoutAbort } from "@/lib/api-client"

// Behaves like fetch on abort: rejects with signal.reason.
const hangingFetch = (_input: unknown, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal
    if (!signal) return
    if (signal.aborted) {
      reject(signal.reason)
      return
    }
    signal.addEventListener("abort", () => reject(signal.reason), { once: true })
  })

const captureErrors = async (run: () => Promise<unknown>) => {
  // logError writes through console.error; capture it instead of printing.
  const consoleRef = globalThis.console
  const originalFetch = globalThis.fetch
  const originalError = consoleRef.error
  const logged: string[] = []
  globalThis.fetch = hangingFetch as typeof fetch
  consoleRef.error = (...args: unknown[]) => {
    logged.push(args.map(String).join(" "))
  }
  // AbortSignal.timeout() uses an unref'd timer, and the mocked fetch holds no
  // handle either. On Node 22 (CI image node:22-bookworm-slim) the event loop
  // empties before the timeout fires and the runner cancels the test
  // ("Promise resolution is still pending but the event loop has already
  // resolved"). A ref'd timer keeps the loop alive until the request settles.
  const keepAlive = setInterval(() => undefined, 1_000)
  try {
    await run().catch(() => undefined)
  } finally {
    clearInterval(keepAlive)
    globalThis.fetch = originalFetch
    consoleRef.error = originalError
  }
  return logged
}

test("an abort started by the caller is not logged", async () => {
  const controller = new AbortController()
  const logged = await captureErrors(() => {
    const pending = apiClient("https://vectobeat.test/a", { signal: controller.signal })
    controller.abort()
    return pending
  })
  assert.deepEqual(logged, [])
})

test("AbortSignal.timeout is logged as a timeout", async () => {
  const logged = await captureErrors(() => apiClient("https://vectobeat.test/b", { signal: AbortSignal.timeout(5) }))
  assert.equal(logged.length, 1)
  assert.match(logged[0], /Timeout for endpoint https:\/\/vectobeat\.test\/b/)
})

test("a setTimeout-driven abort with a TimeoutError reason is logged", async () => {
  const controller = new AbortController()
  const logged = await captureErrors(() => {
    const pending = apiClient("https://vectobeat.test/c", { signal: controller.signal })
    setTimeout(() => controller.abort(new DOMException("Request timed out", "TimeoutError")), 5)
    return pending
  })
  assert.equal(logged.length, 1)
  assert.match(logged[0], /Timeout for endpoint/)
})

test("isTimeoutAbort tells timeouts and caller aborts apart", () => {
  const callerAbort = new AbortController()
  callerAbort.abort()
  assert.equal(isTimeoutAbort(callerAbort.signal.reason, callerAbort.signal), false)

  const timeout = new AbortController()
  timeout.abort(new DOMException("t", "TimeoutError"))
  assert.equal(isTimeoutAbort(new DOMException("aborted", "AbortError"), timeout.signal), true)

  assert.equal(isTimeoutAbort(new DOMException("t", "TimeoutError")), true)
  assert.equal(isTimeoutAbort(new Error("network down")), false)
})
