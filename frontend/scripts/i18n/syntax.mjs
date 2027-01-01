/** Reads texts out of pieces of code. */
import ts from "typescript"

export const TRANSLATORS = new Set(["tr", "translate"])

/** Properties inside `{ en, de }` objects that hold no words for readers. */
export const TECHNICAL_KEYS = new Set(["id", "key", "slug", "href", "url", "value", "command", "icon", "object", "tone"])

const ENTITIES = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: "\u00a0", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", bdquo: "„",
  hellip: "…", ndash: "–", mdash: "—", middot: "·", bull: "•", times: "×", copy: "©", reg: "®", trade: "™", euro: "€",
  larr: "←", rarr: "→", uarr: "↑", darr: "↓",
}

export const normalize = (text) => text.trim().replace(/\s+/g, " ")
export const hasWords = (text) => /\p{L}/u.test(text.replaceAll("{}", ""))

/** Paths, addresses and colours sit next to texts in `{ en, de }` objects. */
export const isTechnical = (text) => /^(\/|#|https?:|mailto:)\S*$/.test(text)

const decodeEntities = (text) =>
  text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, name) => {
    if (name[0] !== "#") return ENTITIES[name] ?? whole
    return String.fromCodePoint(/^#x/i.test(name) ? parseInt(name.slice(2), 16) : Number(name.slice(1)))
  })

/** JSX drops line breaks with the indentation around them; words on separate lines stay separated by one space. */
export const jsxText = (raw) => {
  const lines = raw.split(/\r?\n/)
  const kept = lines
    .map((line, index) => (index > 0 ? line.trimStart() : line))
    .map((line, index) => (index < lines.length - 1 ? line.trimEnd() : line))
    .filter(Boolean)
  return decodeEntities(kept.join(" "))
}

export const unwrap = (node) => {
  while (node && (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isSatisfiesExpression(node) || ts.isNonNullExpression(node))) {
    node = node.expression
  }
  return node
}

const CHOICES = new Set([ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken, ts.SyntaxKind.AmpersandAmpersandToken])

/** The alternatives of `a ? b : c`, `a ?? b`, `a || b` and `a && b`; null for any other expression. */
export const branchesOf = (node) => {
  if (ts.isConditionalExpression(node)) return [node.whenTrue, node.whenFalse]
  if (ts.isBinaryExpression(node) && CHOICES.has(node.operatorToken.kind)) {
    return node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken ? [node.right] : [node.left, node.right]
  }
  return null
}

/** `"a" + b`, but not the sum of two numbers. */
export const isJoin = (node) => {
  if (!ts.isBinaryExpression(node) || node.operatorToken.kind !== ts.SyntaxKind.PlusToken) return false
  return [node.left, node.right].map(unwrap).some((side) => ts.isStringLiteralLike(side) || ts.isTemplateExpression(side) || isJoin(side))
}

export const propertyName = (property) => (property.name && (ts.isIdentifier(property.name) || ts.isStringLiteral(property.name)) ? property.name.text : null)

/** The variable or parameter that an identifier stands for, looked up from the inside out. */
export const findDeclaration = (identifier) => {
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

export const nameOfFunction = (node) => {
  if (node.name && ts.isIdentifier(node.name)) return node.name.text
  return ts.isVariableDeclaration(node.parent) && ts.isIdentifier(node.parent.name) ? node.parent.name.text : null
}
