/** What a call can achieve. */
import ts from "typescript"

/**
 * What calling a value achieves (R7-5):
 * - NONE: no guard involved;
 * - RETURNED: the call yields a guard's verdict, which the caller must use;
 * - CHECKED: a guard ran and its verdict was used.
 */
export const NONE = 0

export const RETURNED = 1
export const CHECKED = 2
export type Reach = typeof NONE | typeof RETURNED | typeof CHECKED

/**
 * A guard (R7b-3): an export of a fixed module. `name` may be a member chain
 * on the import (`stripe.webhooks.constructEvent`). `throws`: the guard
 * throws on failure, so a try block whose catch ends the handler counts.
 * `onlyIn`: the import counts only in these files (paths relative to the
 * project, "/" separators).
 */
export type GuardSpec = { module: string; name: string; throws?: boolean; onlyIn?: string[] }

/** `given`: what a factory was called with, so that `({ verifyUser }) => async (request) => ...` can be followed. */
export type Ctx = { guards: GuardSpec[]; seen: Set<string>; given: Map<ts.Node, readonly ts.Expression[]> }

export const firstVisit = (ctx: Ctx, node: ts.Node) => {
  const key = `${node.getSourceFile().fileName}:${node.pos}:${node.end}:${node.kind}`
  if (ctx.seen.has(key)) return false
  ctx.seen.add(key)
  return true
}
