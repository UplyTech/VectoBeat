/** What a function hands back. */
import ts from "typescript"
import { resolveModule, loadModule, infoFor } from "./modules"
import type { Ctx } from "./reach"
import { findLocalBinding, unwrap, isFunctionNode } from "./syntax"

/** The declaration a value expression stands for: a function, or a binding. */
export const resolveValue = (expr: ts.Expression): ts.Node | null => {
  const inner = unwrap(expr)
  if (isFunctionNode(inner)) return inner
  if (!ts.isIdentifier(inner)) return null
  const local = findLocalBinding(inner, inner.text)
  if (local) return local
  const info = infoFor(inner)
  if (!info) return null
  if (info.declarations.has(inner.text)) return info.declarations.get(inner.text)!
  const imported = info.imports.get(inner.text)
  if (!imported) return null
  const target = resolveModule(info.file, imported.from)
  const targetInfo = target ? loadModule(target) : null
  return targetInfo?.declarations.get(imported.name) ?? null
}

export const functionOf = (node: ts.Node | null): ts.FunctionLikeDeclaration | null => {
  if (!node) return null
  if (isFunctionNode(node)) return node
  if (ts.isVariableDeclaration(node) && node.initializer) {
    const inner = unwrap(node.initializer)
    if (isFunctionNode(inner)) return inner
    return functionOf(resolveValue(inner))
  }
  return null
}

/** Object literals a function returns (its own return statements, not nested functions'). */
export const returnedObjects = (fn: ts.FunctionLikeDeclaration): ts.ObjectLiteralExpression[] => {
  const found: ts.ObjectLiteralExpression[] = []
  if (!fn.body) return found
  if (!ts.isBlock(fn.body)) {
    const inner = unwrap(fn.body)
    if (ts.isObjectLiteralExpression(inner)) found.push(inner)
    return found
  }
  const visit = (node: ts.Node) => {
    if (isFunctionNode(node)) return
    if (ts.isReturnStatement(node) && node.expression) {
      const inner = unwrap(node.expression)
      if (ts.isObjectLiteralExpression(inner)) found.push(inner)
    }
    ts.forEachChild(node, visit)
  }
  ts.forEachChild(fn.body, visit)
  return found
}

/** The argument a factory got for one of its parameters. */
export const givenFor = (parameter: ts.ParameterDeclaration, ctx: Ctx): ts.Expression | null =>
  ctx.given.get(parameter.parent)?.[parameter.parent.parameters.indexOf(parameter)] ?? null

/** Functions a function returns: inline, or named in its own scope. */
export const returnedFunctions = (fn: ts.FunctionLikeDeclaration): ts.Node[] => {
  const found: ts.Node[] = []
  const add = (expr: ts.Expression) => {
    const inner = unwrap(expr)
    if (isFunctionNode(inner)) found.push(inner)
    else if (ts.isIdentifier(inner)) {
      const binding = findLocalBinding(inner, inner.text)
      if (binding) found.push(binding)
    }
  }
  if (!fn.body) return found
  if (!ts.isBlock(fn.body)) {
    add(fn.body)
    return found
  }
  const visit = (node: ts.Node) => {
    if (isFunctionNode(node)) return
    if (ts.isReturnStatement(node) && node.expression) add(node.expression)
    ts.forEachChild(node, visit)
  }
  ts.forEachChild(fn.body, visit)
  return found
}
