/**
 * Static per-handler auth inventory for app/api routes (R5-4, tightened in
 * R6-8).
 *
 * For every exported HTTP handler it decides whether the handler reaches an
 * auth check. Only real calls count: a call whose callee name matches the
 * check pattern, made by the handler itself or by a function it calls. The
 * analysis walks the TypeScript AST, so comments and strings never count,
 * and a helper that is only mentioned (not called) does not count either.
 *
 * Followed: local and module-level functions, imports from the project
 * ("@/..." and relative paths), aliases (`export { h as GET }`), re-exports
 * (`export { GET } from`, `export * from`), injected defaults
 * (`deps.verifyUser ?? verifyRequestForUser`), exported wrappers
 * (`export const GET = withAuth(handler)`), and
 * handler factories per returned property (`const h = createX(); export
 * const GET = h.GET`, `export const { POST } = createX()`): an unchecked
 * DELETE of a factory whose GET is checked is reported.
 */
import { loadModule, moduleExports, HTTP_METHODS } from "./route-handler-auth/modules"
import { CHECKED, type GuardSpec } from "./route-handler-auth/reach"
import { exportReaches } from "./route-handler-auth/values"

export { HTTP_METHODS, ROUTE_FILE } from "./route-handler-auth/modules"
export type { GuardSpec } from "./route-handler-auth/reach"

/** The exported HTTP handlers of a route file. */
export const exportedHandlers = (file: string): string[] => {
  const info = loadModule(file)
  if (!info) return []
  const exported = moduleExports(info)
  return HTTP_METHODS.filter((method) => exported.has(method))
}

/**
 * Whether the exported handler `method` of `file` checks its caller: it, or
 * a function it calls, calls a guard imported from its guard module in code
 * that can run, and a failed check ends the handler early.
 */
export const handlerReachesCheck = (file: string, method: string, guards: GuardSpec[]) => {
  const info = loadModule(file)
  if (!info) return false
  return exportReaches(info, method, { guards, seen: new Set(), given: new Map() }) === CHECKED
}
