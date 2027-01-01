/** All English texts of one file. */
import ts from "typescript"
import { normalize, hasWords, isTechnical, unwrap, isJoin, branchesOf, jsxText, TRANSLATORS, propertyName } from "./syntax.mjs"
import { valueReader } from "./values.mjs"

/** Joins two finds of the same text. A language counts as inline only if every `{ en, de }` place has it. */
export const merge = (a, b) => ({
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

  const addValue = valueReader(file, add, textOf)

  const visit = (node) => {
    if (ts.isJsxElement(node) && node.openingElement.tagName.getText(file) === "T") addChildren(node.children)
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && TRANSLATORS.has(node.expression.text) && node.arguments[0]) {
      addExpression(node.arguments[0])
    }
    // `say("English", "German")`, the short form in the PDF with the data of an account.
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "say" && node.arguments.length === 2) {
      addValue(node.arguments[0], ["de"])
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
