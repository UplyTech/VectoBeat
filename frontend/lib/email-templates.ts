import { marked } from "marked"
import { escapeHtml } from "./email-templates/shared"
import { renderLayout, styleElements, MUTED, type MailLayoutOptions } from "./email-templates/layout"

export { escapeHtml } from "./email-templates/shared"

marked.setOptions({
  gfm: true,
  breaks: true,
})

/**
 * Makes a user-supplied value inert inside a markdown mail: no emphasis, links,
 * images, quotes or lists can be smuggled in, and ":" and "@" are escaped so
 * GFM does not turn URLs or addresses into links. Line breaks become spaces.
 */
export const escapeMarkdown = (value: unknown): string =>
  String(value ?? "")
    .replace(/[\r\n]+/g, " ")
    .replace(/([\\`*_{}\[\]()#+\-.!|>~<&:@])/g, "\\$1")

// Raw HTML in markdown is printed as text, never rendered, and links may only
// point to http(s) or mailto targets.
marked.use({
  renderer: {
    html(token) {
      return escapeHtml(token.text)
    },
  },
  walkTokens(token) {
    if ((token.type === "link" || token.type === "image") && !/^(https?:|mailto:)/i.test(token.href ?? "")) {
      token.href = "#"
    }
  },
})

export const renderMarkdownEmail = ({ markdown, ...layout }: MailLayoutOptions & { markdown: string }) =>
  renderLayout({ ...layout, body: styleElements(marked.parse(markdown) as string) })

/** A mail that lists facts: label and value per row, then an optional free text. All values are escaped here. */
export const renderDetailsEmail = ({ rows, message, ...layout }: MailLayoutOptions & { rows: Array<[string, unknown]>; message?: string }) => {
  const table = rows
    .map(([label, value]) => `<tr><td width="40%"><span style="color:${MUTED};">${escapeHtml(label)}</span></td><td>${escapeHtml(String(value ?? ""))}</td></tr>`)
    .join("")
  const text = message ? `<p>${escapeHtml(message).replace(/\n/g, "<br/>")}</p>` : ""
  return renderLayout({ ...layout, body: styleElements(`<table>${table}</table>${text}`) })
}
