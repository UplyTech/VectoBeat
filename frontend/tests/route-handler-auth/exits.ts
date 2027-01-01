/** Whether a failed check ends the handler. */
import ts from "typescript"
import { isFunctionNode, unwrap } from "./syntax"

/**
 * Whether a statement ends the handler: a return or throw in it, outside nested functions. A throw that is
 * caught again on the way out, without the catch ending the handler, does not count (R7c-1).
 */
export const exits = (statement: ts.Node | undefined): boolean => {
  if (!statement) return false
  let found = false
  const visit = (node: ts.Node) => {
    if (found || isFunctionNode(node)) return
    if (ts.isReturnStatement(node) || (ts.isThrowStatement(node) && !swallowed(node))) {
      found = true
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(statement)
  return found
}

const swallowed = (thrown: ts.Node): boolean => {
  for (let node = thrown; node.parent && !isFunctionNode(node.parent); node = node.parent) {
    const parent = node.parent
    if (ts.isTryStatement(parent) && parent.tryBlock === node && parent.catchClause) return !exits(parent.catchClause.block)
  }
  return false
}

// What a verdict says when it is truthy.
const PASSED = new Set(["ok", "valid", "success", "authorized", "allowed"])

const REFUSED = new Set(["error", "response", "reason", "denied"])

/** The branch of an `if` that runs when the check failed: known by the name of the field, `!` and comparisons (R7c-1). */
const failureBranch = (start: ts.Node, statement: ts.IfStatement): "then" | "else" | "either" => {
  let truthyMeans: "passed" | "refused" | null = null
  const turn = () => {
    if (truthyMeans) truthyMeans = truthyMeans === "passed" ? "refused" : "passed"
  }
  for (let node = start; node !== statement.expression; node = node.parent) {
    const parent = node.parent
    if (ts.isPropertyAccessExpression(parent)) {
      if (PASSED.has(parent.name.text)) truthyMeans = "passed"
      else if (REFUSED.has(parent.name.text)) truthyMeans = "refused"
      else truthyMeans = null
    } else if (ts.isPrefixUnaryExpression(parent)) turn()
    else if (ts.isBinaryExpression(parent)) {
      const other = unwrap(parent.left === node ? parent.right : parent.left)
      const kind = parent.operatorToken.kind
      const equal = [ts.SyntaxKind.EqualsEqualsToken, ts.SyntaxKind.EqualsEqualsEqualsToken].includes(kind)
      const unequal = [ts.SyntaxKind.ExclamationEqualsToken, ts.SyntaxKind.ExclamationEqualsEqualsToken].includes(kind)
      if (equal || unequal) {
        if (other.kind !== ts.SyntaxKind.TrueKeyword && other.kind !== ts.SyntaxKind.FalseKeyword) truthyMeans = null
        else if (equal === (other.kind === ts.SyntaxKind.FalseKeyword)) turn()
      }
    }
  }
  return truthyMeans === null ? "either" : truthyMeans === "refused" ? "then" : "else"
}

/** `if (passed) return data` as the last thing before a refusal: what follows runs only after a failed check. */
const refusalFollows = (statement: ts.IfStatement): boolean => {
  if (!exits(statement.thenStatement) || !statement.parent || !ts.isBlock(statement.parent)) return false
  const next = statement.parent.statements[statement.parent.statements.indexOf(statement) + 1]
  return Boolean(next) && (ts.isThrowStatement(next) || (ts.isReturnStatement(next) && /\b40[134]\b|\.response\b|[Uu]nauthorized|[Ff]orbidden/.test(next.getText())))
}

export const failureExits = (from: ts.Node, statement: ts.IfStatement) => {
  const branch = failureBranch(from, statement)
  if (branch === "then") return exits(statement.thenStatement)
  if (branch === "else") return exits(statement.elseStatement) || refusalFollows(statement)
  return exits(statement.thenStatement) || exits(statement.elseStatement)
}
