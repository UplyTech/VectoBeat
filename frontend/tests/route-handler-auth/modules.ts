/** Reads files and what they bring in and hand on. */
import fs from "node:fs"
import path from "node:path"
import ts from "typescript"

export const HTTP_METHODS = ["GET", "HEAD", "OPTIONS", "POST", "PUT", "PATCH", "DELETE"] as const

/** Route handler files Next.js serves (R6-8: not only route.ts). */
export const ROUTE_FILE = /\/route\.(ts|tsx|js|jsx|mjs)$/

export type ModuleInfo = {
  file: string
  source: ts.SourceFile
  declarations: Map<string, ts.Node>
  imports: Map<string, { from: string; name: string }>
  exportAliases: Map<string, string>
  exportedLocals: Set<string>
  starExports: string[]
}

const cache = new Map<string, ModuleInfo | null>()

export const resolveModule = (fromFile: string, specifier: string): string | null => {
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

export const loadModule = (file: string): ModuleInfo | null => {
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

export const infoFor = (node: ts.Node) => loadModule(node.getSourceFile().fileName)

const packageName = (specifier: string) => specifier.replace(/^node:/, "")

/** Project modules resolve to their file; packages compare by name. */
export const moduleKey = (fromFile: string, specifier: string) =>
  specifier.startsWith("@/") || specifier.startsWith(".") ? resolveModule(fromFile, specifier) : packageName(specifier)

export const relativeToProject = (file: string) => path.relative(process.cwd(), file).split(path.sep).join("/")

/** Names a module exports: own exports, aliases and star re-exports. */
export const moduleExports = (info: ModuleInfo, seen = new Set<string>()): Set<string> => {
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
