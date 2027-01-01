/** Whether a name stands for a check. */
import path from "node:path"
import ts from "typescript"
import type { Ctx, GuardSpec } from "./reach"
import { moduleKey, relativeToProject, infoFor } from "./modules"
import { rootIdentifier, findLocalBinding, dottedName } from "./syntax"

/** The guard an import (plus member chain) stands for, if any. */
export const matchGuard = (file: string, imported: { from: string; name: string }, chain: string, ctx: Ctx): GuardSpec | null => {
  const key = moduleKey(file, imported.from)
  if (!key) return null
  const name = chain ? `${imported.name}.${chain}` : imported.name
  const anchor = path.join(process.cwd(), "route.ts")
  return (
    ctx.guards.find(
      (guard) =>
        guard.name === name &&
        moduleKey(anchor, guard.module) === key &&
        (!guard.onlyIn || guard.onlyIn.includes(relativeToProject(file))),
    ) ?? null
  )
}

/** The guard a callee expression names directly (an import or a member chain on one). */
export const directGuard = (callee: ts.Expression, ctx: Ctx): GuardSpec | null => {
  const root = rootIdentifier(callee)
  if (!root || findLocalBinding(root, root.text)) return null
  const info = infoFor(root)
  const imported = info?.imports.get(root.text)
  if (!info || !imported || info.declarations.has(root.text)) return null
  const dotted = dottedName(callee) ?? ""
  const chain = dotted.slice(root.text.length + 1)
  return matchGuard(info.file, imported, chain, ctx)
}
