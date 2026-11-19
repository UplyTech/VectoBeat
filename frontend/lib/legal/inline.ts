/**
 * Tokenizer for the inline markup of legal texts (see types.ts). Pure, so
 * tests can check it without rendering.
 */
export type InlineToken =
  | { kind: "text"; value: string }
  | { kind: "bold"; value: string }
  | { kind: "open"; value: string }
  | { kind: "link"; label: string; href: string }

const PATTERN = /(\[\[OFFEN:[^\]]*\]\])|\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g

const SAFE_HREF = /^(\/(?!\/)|https:\/\/|mailto:)/

export const tokenizeInline = (input: string): InlineToken[] => {
  const tokens: InlineToken[] = []
  let last = 0
  for (const match of input.matchAll(PATTERN)) {
    const index = match.index ?? 0
    if (index > last) tokens.push({ kind: "text", value: input.slice(last, index) })
    if (match[1]) {
      tokens.push({ kind: "open", value: match[1] })
    } else if (match[2]) {
      tokens.push({ kind: "bold", value: match[2] })
    } else if (match[3] && match[4]) {
      // Only internal paths, https and mailto; anything else stays text.
      if (SAFE_HREF.test(match[4])) tokens.push({ kind: "link", label: match[3], href: match[4] })
      else tokens.push({ kind: "text", value: match[0] })
    }
    last = index + match[0].length
  }
  if (last < input.length) tokens.push({ kind: "text", value: input.slice(last) })
  return tokens
}
