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
import fs from "node:fs"
import path from "node:path"
import ts from "typescript"

export const HTTP_METHODS = ["GET", "HEAD", "OPTIONS", "POST", "PUT", "PATCH", "DELETE"] as const

/** Route handler files Next.js serves (R6-8: not only route.ts). */
export const ROUTE_FILE = /\/route\.(ts|tsx|js|jsx|mjs)$/

type ModuleInfo = {
  file: string
  source: ts.SourceFile
  declarations: Map<string, ts.Node>
  imports: Map<string, { from: string; name: string }>
  exportAliases: Map<string, string>
  exportedLocals: Set<string>
  starExports: string[]
}

const cache = new Map<string, ModuleInfo | null>()

const resolveModule = (fromFile: string, specifier: string): string | null => {
  let base: string
  if (specifier.startsWith("@/")) base = path.join(process.cwd(), specifier.slice(2))
  else if (specifier.startsWith(".")) base = path.resolve(path.dirname(fromFile), specifier)
  else return null
  const candidates = [
    base,
    ...[".ts", ".tsx", ".js", ".jsx", ".mjs"].map((ext) => `${base}${ext}`),
    path.join(base, "index.ts"),
    path.join(base, "index.tsx"),
    path.join(base, "index.js"),
  ]
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate
  }
  return null
}

const isExported = (node: ts.Node) =>
  (ts.canHaveModifiers(node) ? ts.getModifiers(node) ?? [] : []).some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)

const loadModule = (file: string): ModuleInfo | null => {
  const absolute = path.resolve(file)
  if (cache.has(absolute)) return cache.get(absolute)!
  if (!fs.existsSync(absolute)) {
    cache.set(absolute, null)
    return null
  }
  const source = ts.createSourceFile(absolute, fs.readFileSync(absolute, "utf8"), ts.ScriptTarget.Latest, true)
  const info: ModuleInfo = {
    file: absolute,
    source,
    declarations: new Map(),
    imports: new Map(),
    exportAliases: new Map(),
    exportedLocals: new Set(),
    starExports: [],
  }
  const declare = (name: string, node: ts.Node, exported: boolean) => {
    info.declarations.set(name, node)
    if (exported) info.exportedLocals.add(name)
  }
  for (const statement of source.statements) {
    if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) && statement.name) {
      declare(statement.name.text, statement, isExported(statement))
    } else if (ts.isVariableStatement(statement)) {
      const exported = isExported(statement)
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) {
          declare(declaration.name.text, declaration, exported)
        } else if (ts.isObjectBindingPattern(declaration.name)) {
          for (const element of declaration.name.elements) {
            if (ts.isIdentifier(element.name)) declare(element.name.text, element, exported)
          }
        }
      }
    } else if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      const from = statement.moduleSpecifier.text
      const clause = statement.importClause
      if (!clause || clause.isTypeOnly) continue
      if (clause.name) info.imports.set(clause.name.text, { from, name: "default" })
      if (clause.namedBindings && ts.isNamedImports(clause.namedBindings)) {
        for (const element of clause.namedBindings.elements) {
          info.imports.set(element.name.text, { from, name: (element.propertyName ?? element.name).text })
        }
      }
    } else if (ts.isExportDeclaration(statement)) {
      const from = statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier) ? statement.moduleSpecifier.text : null
      if (!statement.exportClause) {
        if (from) info.starExports.push(from)
      } else if (ts.isNamedExports(statement.exportClause)) {
        for (const element of statement.exportClause.elements) {
          const local = (element.propertyName ?? element.name).text
          if (from) {
            info.imports.set(`__reexport__${element.name.text}`, { from, name: local })
            info.exportAliases.set(element.name.text, `__reexport__${element.name.text}`)
          } else {
            info.exportAliases.set(element.name.text, local)
          }
        }
      }
    } else if (ts.isExportAssignment(statement)) {
      info.declarations.set("default", statement.expression)
      info.exportedLocals.add("default")
    }
  }
  cache.set(absolute, info)
  return info
}

const infoFor = (node: ts.Node) => loadModule(node.getSourceFile().fileName)

/**
 * What calling a value achieves (R7-5):
 * - NONE: no guard involved;
 * - RETURNED: the call yields a guard's verdict, which the caller must use;
 * - CHECKED: a guard ran and its verdict was used.
 */
const NONE = 0
const RETURNED = 1
const CHECKED = 2
type Reach = typeof NONE | typeof RETURNED | typeof CHECKED

type Ctx = { pattern: RegExp; seen: Set<string> }

const firstVisit = (ctx: Ctx, node: ts.Node) => {
  const key = `${node.getSourceFile().fileName}:${node.pos}:${node.end}:${node.kind}`
  if (ctx.seen.has(key)) return false
  ctx.seen.add(key)
  return true
}

const unwrap = (expr: ts.Expression): ts.Expression => {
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
const dottedName = (expr: ts.Expression): string | null => {
  const inner = unwrap(expr)
  if (ts.isIdentifier(inner)) return inner.text
  if (ts.isPropertyAccessExpression(inner)) {
    const left = dottedName(inner.expression)
    return left ? `${left}.${inner.name.text}` : inner.name.text
  }
  return null
}

const rootIdentifier = (expr: ts.Expression): ts.Identifier | null => {
  const inner = unwrap(expr)
  if (ts.isIdentifier(inner)) return inner
  if (ts.isPropertyAccessExpression(inner)) return rootIdentifier(inner.expression)
  return null
}

const isFunctionNode = (node: ts.Node): node is ts.FunctionLikeDeclaration =>
  ts.isFunctionDeclaration(node) || ts.isFunctionExpression(node) || ts.isArrowFunction(node) || ts.isMethodDeclaration(node)

/** The declaration a name refers to inside the function scopes around `from` (not the module level). */
const findLocalBinding = (from: ts.Node, name: string): ts.Node | null => {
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

/** Names a module exports: own exports, aliases and star re-exports. */
const moduleExports = (info: ModuleInfo, seen = new Set<string>()): Set<string> => {
  const names = new Set<string>([...info.exportedLocals, ...info.exportAliases.keys()])
  if (seen.has(info.file)) return names
  seen.add(info.file)
  for (const from of info.starExports) {
    const target = resolveModule(info.file, from)
    const targetInfo = target ? loadModule(target) : null
    if (targetInfo) for (const name of moduleExports(targetInfo, seen)) if (name !== "default") names.add(name)
  }
  return names
}

/** Module-level export: local declaration, alias, import or star re-export. */
const exportReaches = (info: ModuleInfo, name: string, ctx: Ctx): Reach => {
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

const isGuardName = (name: string, ctx: Ctx) => ctx.pattern.test(`${name}(`)

const moduleSymbolReaches = (info: ModuleInfo, name: string, ctx: Ctx): Reach => {
  const declaration = info.declarations.get(name)
  if (declaration) return valueReaches(declaration, ctx)
  const imported = info.imports.get(name)
  if (!imported) return NONE
  // R7-5: a guard counts only when it is imported; a local declaration with
  // the same name is followed like any other function (and is no guard).
  if (isGuardName(imported.name, ctx) || isGuardName(name, ctx)) return RETURNED
  const target = resolveModule(info.file, imported.from)
  const targetInfo = target ? loadModule(target) : null
  return targetInfo ? exportReaches(targetInfo, imported.name, ctx) : NONE
}

/** What calling the value `id` names achieves. */
const identifierReaches = (id: ts.Identifier, ctx: Ctx): Reach => {
  const local = findLocalBinding(id, id.text)
  if (local) return valueReaches(local, ctx)
  const info = infoFor(id)
  return info ? moduleSymbolReaches(info, id.text, ctx) : NONE
}

/** The declaration a value expression stands for: a function, or a binding. */
const resolveValue = (expr: ts.Expression): ts.Node | null => {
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

const functionOf = (node: ts.Node | null): ts.FunctionLikeDeclaration | null => {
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
const returnedObjects = (fn: ts.FunctionLikeDeclaration): ts.ObjectLiteralExpression[] => {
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
const valueReaches = (node: ts.Node, ctx: Ctx): Reach => {
  if (!firstVisit(ctx, node)) return NONE
  if (isFunctionNode(node)) return node.body ? bodyReaches(node.body, ctx) : NONE
  if (ts.isClassDeclaration(node)) return NONE
  if (ts.isVariableDeclaration(node)) return node.initializer ? valueReaches(node.initializer, ctx) : NONE
  if (ts.isParameter(node)) return node.initializer ? valueReaches(node.initializer, ctx) : NONE
  if (ts.isBindingElement(node)) {
    // const { POST } = createX()  →  property POST of what createX() returns.
    const declaration = node.parent.parent
    const prop =
      node.propertyName && ts.isIdentifier(node.propertyName) ? node.propertyName.text : ts.isIdentifier(node.name) ? node.name.text : null
    if (prop && ts.isVariableDeclaration(declaration) && declaration.initializer) return memberReaches(declaration.initializer, prop, ctx)
    return NONE
  }
  if (!ts.isExpression(node)) return NONE
  const expr = unwrap(node)
  if (expr !== node) return valueReaches(expr, ctx)
  if (ts.isIdentifier(expr)) return identifierReaches(expr, ctx)
  if (ts.isPropertyAccessExpression(expr)) {
    const root = rootIdentifier(expr)
    // stripe.webhooks.constructEvent and the like: a guard on an imported or module-level object.
    if (root && isGuardName(dottedName(expr) ?? "", ctx) && !findLocalBinding(root, root.text)) return RETURNED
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
    const returned = factory ? returnedFunctions(factory).map((fn) => valueReaches(fn, ctx)) : []
    return Math.max(NONE, ...returned, ...expr.arguments.map((argument) => valueReaches(argument, ctx))) as Reach
  }
  return NONE
}

/** Functions a function returns: inline, or named in its own scope. */
const returnedFunctions = (fn: ts.FunctionLikeDeclaration): ts.Node[] => {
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

/** What calling the callee of `call` achieves, without looking at how the result is used. */
const calleeReaches = (call: ts.CallExpression, ctx: Ctx): Reach => {
  const callee = unwrap(call.expression)
  if (ts.isIdentifier(callee)) return identifierReaches(callee, ctx)
  if (ts.isPropertyAccessExpression(callee)) return valueReaches(callee, ctx)
  if (isFunctionNode(callee)) return valueReaches(callee, ctx)
  return NONE
}

type Usage = "discarded" | "returned" | "used"

/** Whether the result of `call` is used, returned to the caller, or thrown away (R7-5). */
const usageOf = (call: ts.CallExpression): Usage => {
  let node: ts.Node = call
  while (
    node.parent &&
    (ts.isAwaitExpression(node.parent) ||
      ts.isParenthesizedExpression(node.parent) ||
      ts.isAsExpression(node.parent) ||
      ts.isNonNullExpression(node.parent) ||
      ts.isSatisfiesExpression(node.parent))
  ) {
    node = node.parent
  }
  const parent = node.parent
  if (!parent || ts.isExpressionStatement(parent) || ts.isVoidExpression(parent)) return "discarded"
  if (ts.isReturnStatement(parent)) return "returned"
  if (ts.isArrowFunction(parent) && parent.body === node) return "returned"
  if (ts.isVariableDeclaration(parent) && parent.initializer === node) {
    const names: ts.Identifier[] = []
    const collect = (name: ts.BindingName) => {
      if (ts.isIdentifier(name)) names.push(name)
      else for (const element of name.elements) if (!ts.isOmittedExpression(element)) collect(element.name)
    }
    collect(parent.name)
    let scope: ts.Node = parent
    while (scope.parent && !isFunctionNode(scope) && !ts.isSourceFile(scope)) scope = scope.parent
    let referenced = false
    const visit = (child: ts.Node) => {
      if (referenced) return
      if (ts.isIdentifier(child) && !names.includes(child) && names.some((name) => name.text === child.text)) referenced = true
      ts.forEachChild(child, visit)
    }
    visit(scope)
    return referenced ? "used" : "discarded"
  }
  return "used"
}

/** What a call achieves: a guard verdict counts only when it is used. */
const callReaches = (call: ts.CallExpression, ctx: Ctx): Reach => {
  const reach = calleeReaches(call, ctx)
  if (reach !== RETURNED) return reach
  const usage = usageOf(call)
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
const bodyReaches = (body: ts.Node, ctx: Ctx): Reach => {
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

/** The exported HTTP handlers of a route file. */
export const exportedHandlers = (file: string): string[] => {
  const info = loadModule(file)
  if (!info) return []
  const exported = moduleExports(info)
  return HTTP_METHODS.filter((method) => exported.has(method))
}

/**
 * Whether the exported handler `method` of `file` checks its caller: it, or
 * a function it calls, calls an imported guard matching `pattern` in code
 * that can run, and uses the guard's result.
 */
export const handlerReachesCheck = (file: string, method: string, pattern: RegExp) => {
  const info = loadModule(file)
  if (!info) return false
  return exportReaches(info, method, { pattern, seen: new Set() }) === CHECKED
}
