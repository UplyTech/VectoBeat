/** How the answer of a check is used. */
import ts from "typescript"
import { isFunctionNode } from "./syntax"
import { failureExits } from "./exits"

type Usage = "discarded" | "returned" | "used"

const isCarrier = (parent: ts.Node, node: ts.Node) =>
  ts.isAwaitExpression(parent) ||
  ts.isParenthesizedExpression(parent) ||
  ts.isAsExpression(parent) ||
  ts.isNonNullExpression(parent) ||
  ts.isSatisfiesExpression(parent) ||
  (ts.isPrefixUnaryExpression(parent) && parent.operator === ts.SyntaxKind.ExclamationToken) ||
  (ts.isPropertyAccessExpression(parent) && parent.expression === node) ||
  (ts.isBinaryExpression(parent) &&
    [
      ts.SyntaxKind.AmpersandAmpersandToken,
      ts.SyntaxKind.BarBarToken,
      ts.SyntaxKind.QuestionQuestionToken,
      ts.SyntaxKind.EqualsEqualsToken,
      ts.SyntaxKind.EqualsEqualsEqualsToken,
      ts.SyntaxKind.ExclamationEqualsToken,
      ts.SyntaxKind.ExclamationEqualsEqualsToken,
    ].includes(parent.operatorToken.kind))

/** References of the names a declaration (or assignment) binds, in the enclosing function. */
const referencesOf = (binding: ts.Node, names: ts.Identifier[]) => {
  let scope: ts.Node = binding
  while (scope.parent && !isFunctionNode(scope) && !ts.isSourceFile(scope)) scope = scope.parent
  const found: ts.Identifier[] = []
  const visit = (child: ts.Node) => {
    if (ts.isIdentifier(child) && !names.includes(child) && names.some((name) => name.text === child.text)) found.push(child)
    ts.forEachChild(child, visit)
  }
  visit(scope)
  return found
}

/** Variables a statement assigns (`x = ...`), outside nested functions. */
const assignedNames = (statement: ts.Node | undefined): ts.Identifier[] => {
  const found: ts.Identifier[] = []
  const visit = (node: ts.Node) => {
    if (isFunctionNode(node)) return
    if (ts.isBinaryExpression(node) && node.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isIdentifier(node.left)) found.push(node.left)
    ts.forEachChild(node, visit)
  }
  if (statement) visit(statement)
  return found
}

/**
 * How a guard verdict is used (R7-5, R7b-3, R7c-1): it must decide an `if`
 * whose branch for the failed check ends the handler (return/throw), directly
 * or through a variable;
 * returning it hands the decision to the caller. Anything else (ignored,
 * only logged, passed on) does not count.
 */
export const usageOfValue = (start: ts.Node, depth = 0): Usage => {
  let node: ts.Node = start
  while (node.parent && isCarrier(node.parent, node)) node = node.parent
  const parent = node.parent
  if (!parent) return "discarded"
  if (ts.isIfStatement(parent) && parent.expression === node) {
    if (failureExits(start, parent)) return "used"
    // `if (check) authorized = true` ... `if (!authorized) return`: the
    // verdict is carried by a flag that a later exiting if decides on.
    if (depth > 3) return "discarded"
    const flags = [...assignedNames(parent.thenStatement), ...assignedNames(parent.elseStatement)]
    for (const reference of referencesOf(parent, flags)) {
      if (flags.includes(reference)) continue
      if (usageOfValue(reference, depth + 1) === "used") return "used"
    }
    return "discarded"
  }
  if (ts.isReturnStatement(parent)) return "returned"
  if (ts.isArrowFunction(parent) && parent.body === node) return "returned"
  let names: ts.Identifier[] = []
  if (ts.isVariableDeclaration(parent) && parent.initializer === node) {
    const collect = (name: ts.BindingName) => {
      if (ts.isIdentifier(name)) names.push(name)
      else for (const element of name.elements) if (!ts.isOmittedExpression(element)) collect(element.name)
    }
    collect(parent.name)
  } else if (ts.isBinaryExpression(parent) && parent.operatorToken.kind === ts.SyntaxKind.EqualsToken && parent.right === node && ts.isIdentifier(parent.left)) {
    names = [parent.left]
  } else {
    return "discarded"
  }
  if (depth > 3) return "discarded"
  let best: Usage = "discarded"
  for (const reference of referencesOf(parent, names)) {
    const usage = usageOfValue(reference, depth + 1)
    if (usage === "used") return "used"
    if (usage === "returned") best = "returned"
  }
  return best
}
