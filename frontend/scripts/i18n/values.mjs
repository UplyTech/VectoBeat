/** Reads the English half of a text with two languages. */
import ts from "typescript"
import { nameOfFunction, unwrap, TECHNICAL_KEYS, propertyName, findDeclaration, branchesOf, isJoin } from "./syntax.mjs"

/** Reads the value of an `en` property: strings, templates, arrays and objects, also behind a variable or parameter. */
export const valueReader = (file, add, textOf) => {
  const argumentsFor = (owner, index) => {
    const name = nameOfFunction(owner)
    const values = []
    const visit = (node) => {
      if (name && ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === name && node.arguments[index]) {
        values.push(node.arguments[index])
      }
      ts.forEachChild(node, visit)
    }
    visit(file)
    return values
  }

  const addValue = (expression, inline, depth = 0) => {
    const node = unwrap(expression)
    if (!node || depth > 20) return
    if (ts.isArrayLiteralExpression(node)) return node.elements.forEach((element) => addValue(element, inline, depth + 1))
    if (ts.isObjectLiteralExpression(node)) {
      return node.properties.forEach((property) => {
        if (TECHNICAL_KEYS.has(propertyName(property))) return
        if (ts.isPropertyAssignment(property)) addValue(property.initializer, inline, depth + 1)
        else if (ts.isShorthandPropertyAssignment(property)) addValue(property.name, inline, depth + 1)
      })
    }
    if (ts.isIdentifier(node)) {
      const declaration = findDeclaration(node)
      if (declaration?.value) addValue(declaration.value, inline, depth + 1)
      else if (declaration) argumentsFor(declaration.owner, declaration.index).forEach((value) => addValue(value, inline, depth + 1))
      return
    }
    // `hint[0]` of a parameter: the first entry of the array in every call.
    if (ts.isElementAccessExpression(node) && ts.isIdentifier(node.expression) && ts.isNumericLiteral(node.argumentExpression)) {
      const declaration = findDeclaration(node.expression)
      const lists = declaration?.value ? [declaration.value] : declaration ? argumentsFor(declaration.owner, declaration.index) : []
      for (const list of lists.map(unwrap)) {
        const element = ts.isArrayLiteralExpression(list) && list.elements[Number(node.argumentExpression.text)]
        if (element) addValue(element, inline, depth + 1)
      }
      return
    }
    const branches = branchesOf(node)
    if (branches) return branches.forEach((branch) => addValue(branch, inline, depth + 1))
    if (ts.isStringLiteralLike(node) || ts.isTemplateExpression(node) || isJoin(node)) add(textOf(node, inline), inline)
  }
  return addValue
}
