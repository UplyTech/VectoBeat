import test from "node:test"
import assert from "node:assert/strict"
import { createFakePrisma } from "./fake-prisma"
import { deleteUserAccount } from "@/lib/account-deletion"
import { seed, ME } from "./support/account-deletion"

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
