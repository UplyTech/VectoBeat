/**
 * Static per-handler auth inventory for app/api routes (R5-4).
 *
 * For every exported HTTP handler (GET, POST, PUT, PATCH, DELETE) it decides
 * whether the handler reaches an auth check: the check pattern appears in the
 * handler itself or in a function it calls, followed through declarations in
 * the same file and through imports from the project ("@/..." and relative
 * paths). A file-level match is not enough: an unchecked DELETE next to a
 * checked GET is reported.
 */
import fs from "node:fs"
import path from "node:path"
import ts from "typescript"

export const HTTP_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"] as const

type ModuleInfo = {
  file: string
  source: ts.SourceFile
  declarations: Map<string, ts.Node>
  imports: Map<string, { from: string; name: string }>
  exportAliases: Map<string, string>
}

const cache = new Map<string, ModuleInfo | null>()

const resolveModule = (fromFile: string, specifier: string): string | null => {
  let base: string
  if (specifier.startsWith("@/")) base = path.join(process.cwd(), specifier.slice(2))
  else if (specifier.startsWith(".")) base = path.resolve(path.dirname(fromFile), specifier)
  else return null
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")]) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate
  }
  return null
}

const loadModule = (file: string): ModuleInfo | null => {
  const absolute = path.resolve(file)
  if (cache.has(absolute)) return cache.get(absolute)!
  if (!fs.existsSync(absolute)) {
    cache.set(absolute, null)
    return null
  }
  const source = ts.createSourceFile(absolute, fs.readFileSync(absolute, "utf8"), ts.ScriptTarget.Latest, true)
  const info: ModuleInfo = { file: absolute, source, declarations: new Map(), imports: new Map(), exportAliases: new Map() }
  for (const statement of source.statements) {
    if (ts.isFunctionDeclaration(statement) && statement.name) {
      info.declarations.set(statement.name.text, statement)
    } else if (ts.isClassDeclaration(statement) && statement.name) {
      info.declarations.set(statement.name.text, statement)
    } else if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (ts.isIdentifier(declaration.name)) {
          info.declarations.set(declaration.name.text, declaration)
        } else if (ts.isObjectBindingPattern(declaration.name)) {
          // export const { GET, POST } = createHandlers(): each name stands for the factory call.
          for (const element of declaration.name.elements) {
            if (ts.isIdentifier(element.name)) info.declarations.set(element.name.text, declaration)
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
    } else if (ts.isExportDeclaration(statement) && statement.exportClause && ts.isNamedExports(statement.exportClause)) {
      for (const element of statement.exportClause.elements) {
        const local = (element.propertyName ?? element.name).text
        if (statement.moduleSpecifier && ts.isStringLiteral(statement.moduleSpecifier)) {
          info.imports.set(`__reexport__${element.name.text}`, { from: statement.moduleSpecifier.text, name: local })
          info.exportAliases.set(element.name.text, `__reexport__${element.name.text}`)
        } else {
          info.exportAliases.set(element.name.text, local)
        }
      }
    } else if (ts.isExportAssignment(statement)) {
      info.declarations.set("default", statement.expression)
    }
  }
  cache.set(absolute, info)
  return info
}

const identifiersIn = (node: ts.Node) => {
  const names = new Set<string>()
  const visit = (child: ts.Node) => {
    if (ts.isIdentifier(child)) names.add(child.text)
    ts.forEachChild(child, visit)
  }
  visit(node)
  return names
}

/** Whether `name` in `info` reaches a check matching `pattern`. */
const reachesCheck = (info: ModuleInfo, name: string, pattern: RegExp, seen: Set<string>): boolean => {
  const key = `${info.file}#${name}`
  if (seen.has(key)) return false
  seen.add(key)

  const alias = info.exportAliases.get(name)
  if (alias && alias !== name) return reachesSymbol(info, alias, pattern, seen)

  const node = info.declarations.get(name)
  if (!node) {
    const imported = info.imports.get(name)
    if (!imported) return false
    const target = resolveModule(info.file, imported.from)
    const targetInfo = target ? loadModule(target) : null
    return targetInfo ? reachesCheck(targetInfo, imported.name, pattern, seen) : false
  }
  if (pattern.test(node.getText(info.source))) return true
  for (const identifier of identifiersIn(node)) {
    if (identifier === name) continue
    if (reachesSymbol(info, identifier, pattern, seen)) return true
  }
  return false
}

const reachesSymbol = (info: ModuleInfo, name: string, pattern: RegExp, seen: Set<string>): boolean => {
  if (info.declarations.has(name)) return reachesCheck(info, name, pattern, seen)
  const imported = info.imports.get(name)
  if (!imported) return false
  const target = resolveModule(info.file, imported.from)
  if (!target) return false
  const targetInfo = loadModule(target)
  if (!targetInfo) return false
  return reachesCheck(targetInfo, imported.name, pattern, seen)
}

/** The exported HTTP handlers of a route file. */
export const exportedHandlers = (file: string) => {
  const info = loadModule(file)
  if (!info) return []
  const found: string[] = []
  for (const method of HTTP_METHODS) {
    if (info.exportAliases.has(method)) {
      found.push(method)
      continue
    }
    const node = info.declarations.get(method)
    if (!node) continue
    const statement = ts.isVariableDeclaration(node) ? node.parent.parent : node
    const modifiers = ts.canHaveModifiers(statement) ? ts.getModifiers(statement) ?? [] : []
    if (modifiers.some((modifier) => modifier.kind === ts.SyntaxKind.ExportKeyword)) found.push(method)
  }
  return found
}

/** Whether the exported handler `method` of `file` reaches a check matching `pattern`. */
export const handlerReachesCheck = (file: string, method: string, pattern: RegExp) => {
  const info = loadModule(file)
  if (!info) return false
  return reachesCheck(info, method, pattern, new Set())
}
