/**
 * Collects every English interface text and keeps the language files complete.
 *
 *   npm run i18n -- extract           counts, writes nothing
 *   npm run i18n -- add fr            creates or completes lib/i18n/messages/fr.json
 *   npm run i18n -- check [--strict]  what is missing; --strict exits with 1 if anything is
 *   npm run i18n -- sources           writes lib/i18n/texts/website.json, the list behind /translate
 *
 * Collected are `<T>…</T>`, `tr("…")`, `translate("…", …)`, the `en` half of
 * every `{ en, de }` object and all keys of messages/de.json (texts that come
 * from data). Expressions inside a text become `{}`, as in lib/i18n/translate.ts.
 */
import crypto from "node:crypto"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import ts from "typescript"

const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const FOLDERS = ["app", "components", "lib"]
/** The registry itself, and the legal documents, which exist in German and English only (see legalHref). */
const SKIPPED = /^(lib\/i18n|components\/legal|lib\/legal\/(?!checkout\.ts))/
const TRANSLATORS = new Set(["tr", "translate"])
/** Properties inside `{ en, de }` objects that hold no words for readers. */
const TECHNICAL_KEYS = new Set(["id", "key", "slug", "href", "url", "value", "command", "icon", "object", "tone"])
const ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", bdquo: "„",
  hellip: "…", ndash: "–", mdash: "—", middot: "·", bull: "•", times: "×", copy: "©", reg: "®", trade: "™", euro: "€",
  larr: "←", rarr: "→", uarr: "↑", darr: "↓",
}

const sortKeys = (keys) => [...keys].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
const normalize = (text) => text.trim().replace(/\s+/g, " ")
const hasWords = (text) => /\p{L}/u.test(text.replaceAll("{}", ""))
/** Paths, addresses and colours sit next to texts in `{ en, de }` objects. */
const isTechnical = (text) => /^(\/|#|https?:|mailto:)\S*$/.test(text)

const decodeEntities = (text) =>
  text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, name) => {
    if (name[0] !== "#") return ENTITIES[name] ?? whole
    return String.fromCodePoint(/^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1)))
  })

/** JSX drops line breaks with the indentation around them; words on separate lines stay separated by one space. */
const jsxText = (raw) => {
  const lines = raw.split(/\r?\n/)
  const kept = lines
    .map((line, index) => (index > 0 ? line.trimStart() : line))
    .map((line, index) => (index < lines.length - 1 ? line.trimEnd() : line))
    .filter(Boolean)
  return decodeEntities(kept.join(" "))
}

const unwrap = (node) => {
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isNonNullExpression(node))) {
    node = node.expression
  }
  return node
}

const CHOICES = new Set([ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.AmpersandAmpersandToken])

/** The alternatives of `a ? b : c`, `a ?? b`, `a || b` and `a && b`; null for any other expression. */
const branchesOf = (node) => {
  if (ts.isConditionalExpression(node)) return [node.whenTrue, node.whenFalse]
  if (ts.isBinaryExpression(node) && CHOICES.has(node.operatorToken.kind)) {
    return node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ? [node.right] : [node.left, node.right]
  }
  return null
}

/** `"a" + b`, but not the sum of two numbers. */
const isJoin = (node) => {
  if (!ts.isBinaryExpression(node) || node.operatorToken.kind !== ts.SyntaxKind.PlusToken) return false
  return [node.left, node.right].map(unwrap).some((side) => ts.isStringLiteralLike(side) || ts.isTemplateExpression(side) || isJoin(side))
}

const propertyName = (property) => (property.name && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) ? property.name.text : null)

/** The variable or parameter that an identifier stands for, looked up from the inside out. */
const findDeclaration = (identifier) => {
  for (let scope = identifier.parent; scope; scope = scope.parent) {
    if (ts.isFunctionLike(scope)) {
      const index = scope.parameters.findIndex((parameter) => ts.isIdentifier(parameter.name) && parameter.name.text === identifier.text)
      if (index >= 0) return { index, owner: scope }
    }
    if (!ts.isSourceFile(scope) && !ts.isBlock(scope)) continue
    for (const statement of scope.statements) {
      if (!ts.isVariableStatement(statement)) continue
      const found = statement.declarationList.declarations.find((entry) => ts.isIdentifier(entry.name) && entry.name.text === identifier.text)
      if (found?.initializer) return { value: found.initializer }
    }
  }
  return null
}

const nameOfFunction = (node) => {
  if (node.name && ts.isIdentifier(node.name)) return node.name.text
  return ts.isVariableDeclaration(node.parent) && ts.isIdentifier(node.parent.name) ? node.parent.name.text : null
}

/** Joins two finds of the same text. A language counts as inline only if every `{ en, de }` place has it. */
const merge = (a, b) => ({
  catalog: a.catalog || b.catalog,
  inline: a.inline && b.inline ? new Set([...a.inline].filter((language) => b.inline.has(language))) : (a.inline ?? b.inline),
})

/**
 * All English texts of one source file: text -> { catalog, inline }.
 * `catalog`: some place looks the text up in the language file.
 * `inline`: languages that stand next to the text in the code, null without `{ en, de }`.
 */
export const collect = (source, fileName = "source.tsx") => {
  const file = ts.createSourceFile(fileName, source, ts.ScriptTarget.Latest, true, fileName.endsWith(".ts") ? ts.ScriptKind.TS : ts.ScriptKind.TSX)
  const found = new Map()

  const add = (raw, inline) => {
    const text = normalize(raw)
    if (!hasWords(text) || (inline && isTechnical(text))) return
    const entry = { catalog: !inline, inline: inline ? new Set(inline) : null }
    found.set(text, found.has(text) ? merge(found.get(text), entry) : entry)
  }

  /** The expression as text with `{}`; alternatives inside it are added on their own. */
  const textOf = (expression, inline) => {
    const node = unwrap(expression)
    if (ts.isStringLiteralLike(node)) return node.text
    if (ts.isNumericLiteral(node)) return node.text
    if (ts.isTemplateExpression(node)) {
      return node.head.text + node.templateSpans.map((span) => textOf(span.expression, inline) + span.literal.text).join("")
    }
    if (isJoin(node)) {
      return textOf(node.left, inline) + textOf(node.right, inline)
    }
    branchesOf(node)?.forEach((branch) => addExpression(branch, inline))
    return "{}"
  }

  const addExpression = (expression, inline) => {
    const node = unwrap(expression)
    const branches = branchesOf(node)
    if (branches) branches.forEach((branch) => addExpression(branch, inline))
    else add(textOf(node, inline), inline)
  }

  /** `<T>` joins its children into one text, unless there is an element between them. */
  const addChildren = (children) => {
    const parts = children.filter((child) => !(ts.isJsxExpression(child) && !child.expression) && !(ts.isJsxText(child) && !jsxText(child.text)))
    const single = parts.length === 1 || parts.some((part) => !ts.isJsxText(part) && !ts.isJsxExpression(part))
    if (!single) {
      add(parts.map((part) => (ts.isJsxText(part) ? jsxText(part.text) : textOf(part.expression))).join(""))
      return
    }
    for (const part of parts) {
      if (ts.isJsxText(part)) add(jsxText(part.text))
      else if (ts.isJsxExpression(part)) addExpression(part.expression)
    }
  }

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

  /** The value of an `en` property: strings, templates, arrays and objects, also behind a variable or parameter. */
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

  const visit = (node) => {
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(file) === "T") addChildren(node.children)
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && TRANSLATORS.has(node.expression.text) && node.arguments[0]) {
      addExpression(node.arguments[0])
    }
    if (ts.isObjectLiteralExpression(node)) {
      const byName = new Map(node.properties.map((property) => [propertyName(property), property]))
      const english = byName.get("en")
      if (english && byName.has("de")) {
        const inline = [...byName.keys()].filter((name) => name && name !== "en" && /^[a-z]{2,3}$/.test(name))
        if (ts.isPropertyAssignment(english)) addValue(english.initializer, inline)
        else if (ts.isShorthandPropertyAssignment(english)) addValue(english.name, inline)
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(file)
  return found
}

const sourceFiles = (root) =>
  FOLDERS.flatMap((folder) => {
    const start = path.join(root, folder)
    if (!fs.existsSync(start)) return []
    return fs
      .readdirSync(start, { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name) && !entry.name.endsWith(".d.ts"))
      .map((entry) => path.join(entry.parentPath, entry.name))
      .filter((name) => !SKIPPED.test(path.relative(root, name).split(path.sep).join("/")))
      .sort()
  })

const messagesFolder = (root) => path.join(root, "lib", "i18n", "messages")

const readMessages = (root, code) => {
  const file = path.join(messagesFolder(root), `${code}.json`)
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {}
}

/** Texts of the whole project, merged over all files, plus the keys of de.json. */
export const collectProject = (root = PROJECT) => {
  const texts = new Map()
  for (const name of sourceFiles(root)) {
    for (const [text, entry] of collect(fs.readFileSync(name, "utf8"), name)) {
      texts.set(text, { ...(texts.has(text) ? merge(texts.get(text), entry) : entry), fromCode: true })
    }
  }
  for (const text of Object.keys(readMessages(root, "de"))) {
    if (!texts.has(text)) texts.set(text, { catalog: true, inline: null, fromCode: false })
  }
  return texts
}

/** Texts that need an entry in the file of this language. */
const neededFor = (texts, code) => [...texts].filter(([, entry]) => entry.catalog || !entry.inline.has(code)).map(([text]) => text)

const missingFor = (texts, code, messages) => sortKeys(neededFor(texts, code).filter((text) => !messages[text]))

/** Adds the new file to lib/i18n/more-catalogs.ts, so that only the line in languages.ts is left to do by hand. */
const registerCatalog = (root, code) => {
  const files = ["more-catalogs.ts", "catalogs.ts"].map((name) => path.join(root, "lib", "i18n", name)).filter((name) => fs.existsSync(name))
  if (!files.length || files.some((name) => fs.readFileSync(name, "utf8").includes(`./messages/${code}.json`))) return
  const [file] = files
  const source = fs.readFileSync(file, "utf8")
  const next = source
    .replace(/(import \w+ from "\.\/messages\/\w+\.json"\n)(?!import \w+ from "\.\/messages)/, `$1import ${code} from "./messages/${code}.json"\n`)
    .replace(/= \{ ([\w, ]+) \}/, `= { $1, ${code} }`)
  fs.writeFileSync(file, next)
}

/** Creates or completes the file of a language. Existing translations stay, also those without a place in the code. */
export const addLanguage = (code, root = PROJECT) => {
  const messages = readMessages(root, code)
  const keys = sortKeys(new Set([...neededFor(collectProject(root), code), ...Object.keys(messages)]))
  const complete = Object.fromEntries(keys.map((key) => [key, messages[key] ?? ""]))
  fs.mkdirSync(messagesFolder(root), { recursive: true })
  fs.writeFileSync(path.join(messagesFolder(root), `${code}.json`), `${JSON.stringify(complete, null, 2)}\n`)
  registerCatalog(root, code)
  return { total: keys.length, missing: keys.filter((key) => !complete[key]).length }
}

/** Per language file: how many texts it needs and which are missing. */
export const checkLanguages = (root = PROJECT) => {
  const texts = collectProject(root)
  const codes = fs.existsSync(messagesFolder(root)) ? fs.readdirSync(messagesFolder(root)).filter((name) => name.endsWith(".json")).map((name) => name.slice(0, -5)) : []
  return codes.sort().map((code) => ({
    code,
    total: neededFor(texts, code).length,
    missing: missingFor(texts, code, readMessages(root, code)),
  }))
}

/** Enough to tell a few thousand texts apart, see lib/i18n/source-texts.ts. */
const shortHash = (text) => crypto.createHash("sha256").update(text).digest("hex").slice(0, 10)

/** Pages that only the team sees. Volunteers have better things to do than to translate those. */
const TEAM_ONLY = /^(components\/team|app\/control-panel\/admin|app\/api|lib\/team)\//

/**
 * What volunteers can translate. The running website has no source code to read, so the
 * list is a file. `inline` texts have their German version next to them in the code.
 * `places` says which texts stand in a file, in their order there, by the beginning of their hash.
 */
export const listSources = (root = PROJECT) => {
  const texts = new Map()
  const files = new Map()
  for (const name of sourceFiles(root)) {
    const file = path.relative(root, name).split(path.sep).join("/")
    if (TEAM_ONLY.test(file)) continue
    const own = collect(fs.readFileSync(name, "utf8"), name)
    if (own.size) files.set(file, [...own.keys()])
    for (const [text, entry] of own) texts.set(text, texts.has(text) ? merge(texts.get(text), entry) : entry)
  }
  // Texts from data stand only in the German file.
  const everywhere = collectProject(root)
  for (const [text, entry] of everywhere) if (!entry.fromCode) texts.set(text, entry)
  const german = readMessages(root, "de")
  const isCatalog = (text, entry) => entry.catalog || Boolean(german[text])
  const catalog = sortKeys([...texts].filter(([text, entry]) => isCatalog(text, entry)).map(([text]) => text))
  const inline = sortKeys([...texts].filter(([text, entry]) => !isCatalog(text, entry)).map(([text]) => text))
  return { catalog, inline, places: Object.fromEntries([...files].map(([file, own]) => [file, own.map(shortHash).join(" ")])) }
}

const sourcesFile = (root) => path.join(root, "lib", "i18n", "texts", "website.json")
/** One line for each text and each file, so that a change stays readable on GitHub. */
const sourcesJson = (root) => {
  const { catalog, inline, places } = listSources(root)
  const lists = JSON.stringify({ catalog, inline }, null, 1).slice(0, -2)
  const files = Object.entries(places).map(([file, texts]) => `  ${JSON.stringify(file)}: ${JSON.stringify(texts)}`)
  return `${lists},\n "places": {\n${files.join(",\n")}\n }\n}\n`
}
const sourcesAreOld = (root = PROJECT) => !fs.existsSync(sourcesFile(root)) || fs.readFileSync(sourcesFile(root), "utf8") !== sourcesJson(root)

/** The same share as in lib/i18n/share.ts, seen from the other side. */
const NOT_ONLINE = 0.2

const USAGE = "Usage: npm run i18n -- extract | add <code> | check [--strict] | sources"

const run = ([command, ...rest]) => {
  if (command === "extract") {
    const entries = [...collectProject().values()]
    console.log(`${entries.length} texts`)
    console.log(`  ${entries.filter((entry) => entry.fromCode && entry.catalog).length} looked up in the language file (<T>, tr, translate)`)
    console.log(`  ${entries.filter((entry) => entry.fromCode && !entry.catalog).length} only as { en, de } in the code`)
    console.log(`  ${entries.filter((entry) => !entry.fromCode).length} only in messages/de.json (texts from data)`)
    return 0
  }
  if (command === "add" && /^[a-z]{2,3}$/.test(rest[0] ?? "") && rest[0] !== "en") {
    const { total, missing } = addLanguage(rest[0])
    console.log(`lib/i18n/messages/${rest[0]}.json: ${total} texts, ${missing} without translation`)
    return 0
  }
  if (command === "sources") {
    fs.mkdirSync(path.dirname(sourcesFile(PROJECT)), { recursive: true })
    fs.writeFileSync(sourcesFile(PROJECT), sourcesJson(PROJECT))
    const { catalog, inline } = listSources()
    console.log(`lib/i18n/texts/website.json: ${catalog.length + inline.length} texts`)
    return 0
  }
  if (command === "check") {
    if (sourcesAreOld()) console.log("The list for /translate is out of date: npm run i18n -- sources")
    const languages = checkLanguages()
    for (const { code, total, missing } of languages) {
      // Volunteers are still at work on it, see docs/translations.md.
      if (missing.length > total * NOT_ONLINE) {
        console.log(`${code}: ${total - missing.length} of ${total} translated, not online yet`)
        continue
      }
      console.log(`${code}: ${missing.length} of ${total} missing`)
      missing.slice(0, 20).forEach((text) => console.log(`  ${JSON.stringify(text)}`))
      if (missing.length > 20) console.log(`  … and ${missing.length - 20} more`)
    }
    return rest.includes("--strict") && languages.some(({ total, missing }) => missing.length > 0 && missing.length <= total * NOT_ONLINE) ? 1 : 0
  }
  console.error(USAGE)
  return 1
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = run(process.argv.slice(2))
