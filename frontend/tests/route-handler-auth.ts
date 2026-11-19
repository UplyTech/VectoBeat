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
const exportReaches = (info: ModuleInfo, name: string, ctx: Ctx): boolean => {
  const alias = info.exportAliases.get(name)
  if (alias && alias !== name) return moduleSymbolReaches(info, alias, ctx)
  if (info.declarations.has(name) || info.imports.has(name)) return moduleSymbolReaches(info, name, ctx)
  for (const from of info.starExports) {
    const target = resolveModule(info.file, from)
    const targetInfo = target ? loadModule(target) : null
    if (targetInfo && moduleExports(targetInfo).has(name)) return exportReaches(targetInfo, name, ctx)
  }
  return false
}

const moduleSymbolReaches = (info: ModuleInfo, name: string, ctx: Ctx): boolean => {
  const declaration = info.declarations.get(name)
  if (declaration) return valueReaches(declaration, ctx)
  const imported = info.imports.get(name)
  if (!imported) return false
  const target = resolveModule(info.file, imported.from)
  const targetInfo = target ? loadModule(target) : null
  return targetInfo ? exportReaches(targetInfo, imported.name, ctx) : false
}

/** Whether calling what `id` names performs a check. */
const identifierReaches = (id: ts.Identifier, ctx: Ctx): boolean => {
  if (ctx.pattern.test(`${id.text}(`)) return true
  const local = findLocalBinding(id, id.text)
  if (local) return valueReaches(local, ctx)
  const info = infoFor(id)
  return info ? moduleSymbolReaches(info, id.text, ctx) : false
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

/** Whether calling property `prop` of the value `expr` performs a check. */
const memberReaches = (expr: ts.Expression, prop: string, ctx: Ctx): boolean => {
  const inner = unwrap(expr)
  if (ts.isObjectLiteralExpression(inner)) {
    for (const property of inner.properties) {
      if (ts.isShorthandPropertyAssignment(property) && property.name.text === prop) return identifierReaches(property.name, ctx)
      if (ts.isPropertyAssignment(property) && ts.isIdentifier(property.name) && property.name.text === prop) return valueReaches(property.initializer, ctx)
      if (ts.isMethodDeclaration(property) && ts.isIdentifier(property.name) && property.name.text === prop) return valueReaches(property, ctx)
    }
    return false
  }
  if (ts.isCallExpression(inner)) {
    // A factory: the property of the object it returns.
    const factory = functionOf(resolveValue(inner.expression))
    if (!factory) return false
    return returnedObjects(factory).some((object) => memberReaches(object, prop, ctx))
  }
  if (ts.isIdentifier(inner)) {
    const binding = resolveValue(inner)
    if (binding && ts.isVariableDeclaration(binding) && binding.initializer) return memberReaches(binding.initializer, prop, ctx)
  }
  return false
}

/** Whether calling the value a node stands for performs a check. */
const valueReaches = (node: ts.Node, ctx: Ctx): boolean => {
  if (!firstVisit(ctx, node)) return false
  if (isFunctionNode(node)) return node.body ? bodyReaches(node.body, ctx) : false
  if (ts.isClassDeclaration(node)) return false
  if (ts.isVariableDeclaration(node)) return node.initializer ? valueReaches(node.initializer, ctx) : false
  if (ts.isParameter(node)) return node.initializer ? valueReaches(node.initializer, ctx) : false
  if (ts.isBindingElement(node)) {
    // const { POST } = createX()  →  property POST of what createX() returns.
    const declaration = node.parent.parent
    const prop =
      node.propertyName && ts.isIdentifier(node.propertyName) ? node.propertyName.text : ts.isIdentifier(node.name) ? node.name.text : null
    if (prop && ts.isVariableDeclaration(declaration) && declaration.initializer) return memberReaches(declaration.initializer, prop, ctx)
    return false
  }
  if (!ts.isExpression(node)) return false
  const expr = unwrap(node)
  if (expr !== node) return valueReaches(expr, ctx)
  if (ts.isIdentifier(expr)) return identifierReaches(expr, ctx)
  if (ts.isPropertyAccessExpression(expr)) {
    if (ctx.pattern.test(`${dottedName(expr) ?? ""}(`)) return true
    return memberReaches(expr.expression, expr.name.text, ctx)
  }
  if (ts.isBinaryExpression(expr)) {
    // deps.verifyUser ?? verifyRequestForUser: the default applies in production.
    return valueReaches(expr.left, ctx) || valueReaches(expr.right, ctx)
  }
  if (ts.isConditionalExpression(expr)) return valueReaches(expr.whenTrue, ctx) || valueReaches(expr.whenFalse, ctx)
  if (ts.isCallExpression(expr)) {
    // A wrapper such as withAuth(handler): the wrapper checks, or the wrapped function does.
    return callReaches(expr, ctx) || expr.arguments.some((argument) => valueReaches(argument, ctx))
  }
  return false
}

/** Whether a call checks: its callee is a guard, or calling the callee reaches one. */
const callReaches = (call: ts.CallExpression, ctx: Ctx): boolean => {
  const name = dottedName(call.expression)
  if (name && ctx.pattern.test(`${name}(`)) return true
  const callee = unwrap(call.expression)
  if (ts.isIdentifier(callee)) {
    if (identifierReaches(callee, ctx)) return true
  } else if (ts.isPropertyAccessExpression(callee)) {
    if (memberReaches(callee.expression, callee.name.text, ctx)) return true
  } else if (isFunctionNode(callee)) {
    if (valueReaches(callee, ctx)) return true
  }
  // Inline callbacks are part of the body walk; functions passed by name
  // are not followed (only an exported wrapper's arguments are, see
  // valueReaches), so a mere mention never counts.
  return false
}

/** Whether any call made in a function body (including its inline callbacks) checks. */
const bodyReaches = (body: ts.Node, ctx: Ctx): boolean => {
  let found = false
  const visit = (node: ts.Node) => {
    if (found || ts.isTypeNode(node)) return
    if (ts.isCallExpression(node) && callReaches(node, ctx)) {
      found = true
      return
    }
    ts.forEachChild(node, visit)
  }
  visit(body)
  return found
}

/** The exported HTTP handlers of a route file. */
export const exportedHandlers = (file: string): string[] => {
  const info = loadModule(file)
  if (!info) return []
  const exported = moduleExports(info)
  return HTTP_METHODS.filter((method) => exported.has(method))
}

/** Whether the exported handler `method` of `file` reaches a call matching `pattern`. */
export const handlerReachesCheck = (file: string, method: string, pattern: RegExp) => {
  const info = loadModule(file)
  if (!info) return false
  return exportReaches(info, method, { pattern, seen: new Set() })
}
