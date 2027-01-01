/** What the calls in a function achieve. */
import ts from "typescript"
import { NONE, RETURNED, CHECKED, type Ctx, type Reach } from "./reach"
import { unwrap, isFunctionNode } from "./syntax"
import { identifierReaches, valueReaches } from "./values"
import { exits } from "./exits"
import { directGuard } from "./guards"
import { usageOfValue } from "./usage"

/** What calling the callee of `call` achieves, without looking at how the result is used. */
const calleeReaches = (call: ts.CallExpression, ctx: Ctx): Reach => {
  const callee = unwrap(call.expression)
  if (ts.isIdentifier(callee)) return identifierReaches(callee, ctx)
  if (ts.isPropertyAccessExpression(callee)) return valueReaches(callee, ctx)
  if (isFunctionNode(callee)) return valueReaches(callee, ctx)
  return NONE
}

/** For a guard that throws: inside a try block whose catch ends the handler. */
const caughtAndExits = (call: ts.CallExpression) => {
  for (let node: ts.Node = call; node.parent && !isFunctionNode(node.parent); node = node.parent) {
    const parent = node.parent
    if (ts.isTryStatement(parent) && parent.tryBlock === node) return exits(parent.catchClause?.block)
  }
  return false
}

/** What a call achieves: a guard verdict counts only when it decides the response. */
const callReaches = (call: ts.CallExpression, ctx: Ctx): Reach => {
  const reach = calleeReaches(call, ctx)
  if (reach !== RETURNED) return reach
  if (directGuard(call.expression, ctx)?.throws && caughtAndExits(call)) return CHECKED
  const usage = usageOfValue(call)
  return usage === "used" ? CHECKED : usage === "returned" ? RETURNED : NONE
}

const isConstantFalse = (expr: ts.Expression) => {
  const inner = unwrap(expr)
  return (
    inner.kind === ts.SyntaxKind.FalseKeyword ||
    inner.kind === ts.SyntaxKind.NullKeyword ||
    (ts.isNumericLiteral(inner) && Number(inner.text) === 0) ||
    (ts.isStringLiteral(inner) && inner.text === "") ||
    (ts.isIdentifier(inner) && inner.text === "undefined")
  )
}

/**
 * What the calls in a function body achieve. Skipped (R7-5): branches that
 * can never run (`if (false)`), and nested functions that are only defined;
 * a nested function counts when it is called (followed through the call) or
 * passed inline as a callback.
 */
export const bodyReaches = (body: ts.Node, ctx: Ctx): Reach => {
  let best: Reach = NONE
  const visit = (node: ts.Node) => {
    if (best === CHECKED || ts.isTypeNode(node)) return
    if (isFunctionNode(node) && node !== body.parent) {
      const parent = node.parent
      const isCallback = parent && ts.isCallExpression(parent) && parent.arguments.some((argument) => unwrap(argument) === node)
      if (!isCallback) return
    }
    if (ts.isIfStatement(node) && isConstantFalse(node.expression)) {
      if (node.elseStatement) visit(node.elseStatement)
      return
    }
    if (ts.isCallExpression(node)) {
      best = Math.max(best, callReaches(node, ctx)) as Reach
      if (best === CHECKED) return
    }
    ts.forEachChild(node, visit)
  }
  visit(body)
  return best
}
