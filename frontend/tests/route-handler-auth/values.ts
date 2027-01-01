/** Follows a value to the function behind it. */
import ts from "typescript"
import { resolveModule, loadModule, moduleExports, infoFor, type ModuleInfo } from "./modules"
import { NONE, RETURNED, firstVisit, type Ctx, type Reach } from "./reach"
import { matchGuard, directGuard } from "./guards"
import { findLocalBinding, unwrap, isFunctionNode } from "./syntax"
import { bodyReaches } from "./calls"
import { functionOf, resolveValue, returnedObjects, givenFor, returnedFunctions } from "./objects"

/** Module-level export: local declaration, alias, import or star re-export. */
export const exportReaches = (info: ModuleInfo, name: string, ctx: Ctx): Reach => {
  const alias = info.exportAliases.get(name)
  if (alias && alias !== name) return moduleSymbolReaches(info, alias, ctx)
  if (info.declarations.has(name) || info.imports.has(name)) return moduleSymbolReaches(info, name, ctx)
  for (const from of info.starExports) {
    const target = resolveModule(info.file, from)
    const targetInfo = target ? loadModule(target) : null
    if (targetInfo && moduleExports(targetInfo).has(name)) return exportReaches(targetInfo, name, ctx)
  }
  return NONE
}

const moduleSymbolReaches = (info: ModuleInfo, name: string, ctx: Ctx): Reach => {
  const declaration = info.declarations.get(name)
  if (declaration) return valueReaches(declaration, ctx)
  const imported = info.imports.get(name)
  if (!imported) return NONE
  // R7-5/R7b-3: a guard counts only when it is imported from its guard
  // module (original name, not the alias); a local declaration or another
  // module's function of the same name is followed like any other function.
  if (matchGuard(info.file, imported, "", ctx)) return RETURNED
  const target = resolveModule(info.file, imported.from)
  const targetInfo = target ? loadModule(target) : null
  return targetInfo ? exportReaches(targetInfo, imported.name, ctx) : NONE
}

/** What calling the value `id` names achieves. */
export const identifierReaches = (id: ts.Identifier, ctx: Ctx): Reach => {
  const local = findLocalBinding(id, id.text)
  if (local) return valueReaches(local, ctx)
  const info = infoFor(id)
  return info ? moduleSymbolReaches(info, id.text, ctx) : NONE
}

/** What calling property `prop` of the value `expr` achieves. */
const memberReaches = (expr: ts.Expression, prop: string, ctx: Ctx): Reach => {
  const inner = unwrap(expr)
  if (ts.isObjectLiteralExpression(inner)) {
    for (const property of inner.properties) {
      if (ts.isShorthandPropertyAssignment(property) && property.name.text === prop) return identifierReaches(property.name, ctx)
      if (ts.isPropertyAssignment(property) && ts.isIdentifier(property.name) && property.name.text === prop) return valueReaches(property.initializer, ctx)
      if (ts.isMethodDeclaration(property) && ts.isIdentifier(property.name) && property.name.text === prop) return valueReaches(property, ctx)
    }
    return NONE
  }
  if (ts.isCallExpression(inner)) {
    // A factory: the property of the object it returns.
    const factory = functionOf(resolveValue(inner.expression))
    if (!factory) return NONE
    return Math.max(NONE, ...returnedObjects(factory).map((object) => memberReaches(object, prop, ctx))) as Reach
  }
  if (ts.isIdentifier(inner)) {
    const binding = resolveValue(inner)
    if (binding && ts.isVariableDeclaration(binding) && binding.initializer) return memberReaches(binding.initializer, prop, ctx)
  }
  return NONE
}

/** What calling the value a node stands for achieves. */
export const valueReaches = (node: ts.Node, ctx: Ctx): Reach => {
  if (!firstVisit(ctx, node)) return NONE
  if (isFunctionNode(node)) return node.body ? bodyReaches(node.body, ctx) : NONE
  if (ts.isClassDeclaration(node)) return NONE
  if (ts.isVariableDeclaration(node)) return node.initializer ? valueReaches(node.initializer, ctx) : NONE
  if (ts.isParameter(node)) {
    const given = givenFor(node, ctx)
    return given ? valueReaches(given, ctx) : node.initializer ? valueReaches(node.initializer, ctx) : NONE
  }
  if (ts.isBindingElement(node)) {
    // const { POST } = createX()  →  property POST of what createX() returns.
    const declaration = node.parent.parent
    const prop =
      node.propertyName && ts.isIdentifier(node.propertyName) ? node.propertyName.text : ts.isIdentifier(node.name) ? node.name.text : null
    if (prop && ts.isVariableDeclaration(declaration) && declaration.initializer) return memberReaches(declaration.initializer, prop, ctx)
    const given = prop && ts.isParameter(declaration) ? givenFor(declaration, ctx) : null
    return prop && given ? memberReaches(given, prop, ctx) : NONE
  }
  if (!ts.isExpression(node)) return NONE
  const expr = unwrap(node)
  if (expr !== node) return valueReaches(expr, ctx)
  if (ts.isIdentifier(expr)) return identifierReaches(expr, ctx)
  if (ts.isPropertyAccessExpression(expr)) {
    // stripe.webhooks.constructEvent and the like: a member chain on an imported guard object.
    if (directGuard(expr, ctx)) return RETURNED
    return memberReaches(expr.expression, expr.name.text, ctx)
  }
  if (ts.isBinaryExpression(expr)) {
    // deps.verifyUser ?? verifyRequestForUser: the default applies in production.
    return Math.max(valueReaches(expr.left, ctx), valueReaches(expr.right, ctx)) as Reach
  }
  if (ts.isConditionalExpression(expr)) return Math.max(valueReaches(expr.whenTrue, ctx), valueReaches(expr.whenFalse, ctx)) as Reach
  if (ts.isCallExpression(expr)) {
    // The value is what a call returns: a factory's handler
    // (`export const GET = createHandler()`) or a wrapper such as
    // withAuth(handler), which runs the function it returns and, assumed,
    // the wrapped function.
    const factory = functionOf(resolveValue(expr.expression))
    if (factory) ctx.given.set(factory, expr.arguments)
    const returned = factory ? returnedFunctions(factory).map((fn) => valueReaches(fn, ctx)) : []
    return Math.max(NONE, ...returned, ...expr.arguments.map((argument) => valueReaches(argument, ctx))) as Reach
  }
  return NONE
}
