/** Small questions about a piece of code. */
import ts from "typescript"

export const unwrap = (expr: ts.Expression): ts.Expression => {
  let current = expr
  while (
    ts.isParenthesizedExpression(current) ||
    ts.isAwaitExpression(current) ||
    ts.isAsExpression(current) ||
    ts.isNonNullExpression(current) ||
    ts.isTypeAssertionExpression(current) ||
    ts.isSatisfiesExpression(current)
  ) {
    current = current.expression
  }
  return current
}

/** `a.b.c` for identifier/property chains, else null. */
export const dottedName = (expr: ts.Expression): string | null => {
  const inner = unwrap(expr)
  if (ts.isIdentifier(inner)) return inner.text
  if (ts.isPropertyAccessExpression(inner)) {
    const left = dottedName(inner.expression)
    return left ? `${left}.${inner.name.text}` : inner.name.text
  }
  return null
}

export const rootIdentifier = (expr: ts.Expression): ts.Identifier | null => {
  const inner = unwrap(expr)
  if (ts.isIdentifier(inner)) return inner
  if (ts.isPropertyAccessExpression(inner)) return rootIdentifier(inner.expression)
  return null
}

export const isFunctionNode = (node: ts.Node): node is ts.FunctionLikeDeclaration =>
  ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node)

/** The declaration a name refers to inside the function scopes around `from` (not the module level). */
export const findLocalBinding = (from: ts.Node, name: string): ts.Node | null => {
  for (let node: ts.Node | undefined = from.parent; node && !ts.isSourceFile(node); node = node.parent) {
    if (isFunctionNode(node)) {
      for (const parameter of node.parameters) {
        if (ts.isIdentifier(parameter.name) && parameter.name.text === name) return parameter
        if (ts.isObjectBindingPattern(parameter.name)) {
          for (const element of parameter.name.elements) if (ts.isIdentifier(element.name) && element.name.text === name) return element
        }
      }
    }
    const statements = ts.isBlock(node) || ts.isModuleBlock(node) || ts.isCaseClause(node) || ts.isDefaultClause(node) ? node.statements : null
    if (!statements) continue
    for (const statement of statements) {
      if (ts.isFunctionDeclaration(statement) && statement.name?.text === name) return statement
      if (ts.isVariableStatement(statement)) {
        for (const declaration of statement.declarationList.declarations) {
          if (ts.isIdentifier(declaration.name) && declaration.name.text === name) return declaration
          if (ts.isObjectBindingPattern(declaration.name)) {
            for (const element of declaration.name.elements) if (ts.isIdentifier(element.name) && element.name.text === name) return element
          }
        }
      }
    }
  }
  return null
}
