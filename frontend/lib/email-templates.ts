import { marked } from "marked"
import { legalHref, type UiLanguage } from "./ui-language-detect"
import { pick, type Words } from "./i18n/translate"

marked.setOptions({
  gfm: true,
  breaks: true,
})

export const escapeHtml = (value: string): string =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")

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

type MailButton = { label: string; url: string }

interface MailLayoutOptions {
  /** Language of the frame (footer, links); the content comes translated. */
  language?: UiLanguage
  title: string
  intro?: string
  button?: MailButton
  /** Why the recipient gets this mail. Plain text. */
  footer?: string
}

const appUrl =
  process.env.NEXT_PUBLIC_URL ||
  (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000")
const normalizedAppUrl = appUrl.replace(/\/$/, "")

const LOGO_URL = "https://vectobeat.uplytech.de/logo.png"
const FONT = "font-family:system-ui,-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;"
const MUTED = "#a9a3b3"
const LINE = "#2a2730"

/** Mail programs ignore style sheets, so every element carries its style. */
const ELEMENT_STYLES: Record<string, string> = {
  p: "margin:0 0 16px;",
  a: "color:#ffa04d;word-break:break-word;",
  ul: "margin:0 0 16px;padding-left:22px;",
  ol: "margin:0 0 16px;padding-left:22px;",
  li: "margin:0 0 6px;",
  h1: "margin:24px 0 12px;font-size:22px;line-height:1.3;",
  h2: "margin:24px 0 12px;font-size:20px;line-height:1.3;",
  h3: "margin:20px 0 10px;font-size:17px;line-height:1.4;",
  blockquote: "margin:0 0 16px;padding:2px 0 2px 16px;border-left:3px solid #9d70ff;",
  hr: `margin:24px 0;border:0;border-top:1px solid ${LINE};`,
  code: "padding:2px 6px;background:#1a181f;border-radius:5px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:14px;",
  pre: "margin:0 0 16px;padding:12px;background:#1a181f;border-radius:10px;white-space:pre-wrap;",
  img: "max-width:100%;height:auto;",
  table: "width:100%;margin:0 0 16px;border-collapse:collapse;",
  th: `padding:10px 12px 10px 0;border-bottom:1px solid ${LINE};text-align:left;vertical-align:top;`,
  td: `padding:10px 12px 10px 0;border-bottom:1px solid ${LINE};text-align:left;vertical-align:top;word-break:break-word;`,
}

// Only the renderer's own tags are left at this point: "<" from users is escaped.
const styleElements = (html: string) =>
  html.replace(/<([a-z][a-z0-9]*)(?=[\s>])/g, (tag, name: string) => (ELEMENT_STYLES[name] ? `${tag} style="${ELEMENT_STYLES[name]}"` : tag))

const FRAME: Words<{ account: string; support: string; terms: string; privacy: string; imprint: string }> = {
  en: {
    account: "You get this mail because it is about your VectoBeat account.",
    support: "Get help",
    terms: "Terms",
    privacy: "Privacy",
    imprint: "Legal notice",
  },
  de: {
    account: "Du bekommst diese Mail, weil es um dein VectoBeat-Konto geht.",
    support: "Hilfe",
    terms: "AGB",
    privacy: "Datenschutz",
    imprint: "Impressum",
  },
}

/** The frame of every mail. `body` is finished HTML; whoever builds it escapes user values. */
const renderLayout = ({ language = "de", title, intro, button, footer, body }: MailLayoutOptions & { body: string }) => {
  const frame = pick(FRAME, language)
  const links: Array<[string, string]> = [
    [frame.support, "/support-desk"],
    [frame.terms, legalHref("/terms", language)],
    [frame.privacy, legalHref("/privacy", language)],
    [frame.imprint, legalHref("/imprint", language)],
  ]
  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="dark" />
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#0a0a0c;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#0a0a0c" style="background:#0a0a0c;color:#f4f1f6;${FONT}">
  <tr>
    <td align="center" style="padding:32px 20px;">
      <!--[if mso]><table role="presentation" width="600" cellspacing="0" cellpadding="0"><tr><td><![endif]-->
      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:600px;text-align:left;">
        <tr>
          <td style="padding-bottom:28px;">
            <a href="${normalizedAppUrl}" style="color:#f4f1f6;font-size:18px;font-weight:800;text-decoration:none;"><img src="${LOGO_URL}" alt="" width="40" height="40" style="border:0;vertical-align:middle;margin-right:10px;" />VectoBeat</a>
          </td>
        </tr>
        <tr>
          <td style="color:#f4f1f6;font-size:16px;line-height:1.6;">
            <h1 style="margin:0 0 16px;font-size:26px;line-height:1.25;color:#f4f1f6;">${escapeHtml(title)}</h1>
            ${intro ? `<p style="margin:0 0 16px;color:${MUTED};">${escapeHtml(intro)}</p>` : ""}
            <!-- content -->${body}<!-- /content -->
            ${
              button
                ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:8px 0 0;"><tr><td bgcolor="#ff8a1e" style="background-color:#ff8a1e;background-image:linear-gradient(100deg,#ff8a1e,#9d70ff);border-radius:10px;"><a href="${escapeHtml(button.url)}" style="display:inline-block;padding:13px 22px;color:#1a0b02;font-size:16px;font-weight:700;text-decoration:none;">${escapeHtml(button.label)}</a></td></tr></table>`
                : ""
            }
          </td>
        </tr>
        <tr>
          <td style="padding-top:36px;">
            <p style="margin:0;padding-top:18px;border-top:1px solid ${LINE};color:${MUTED};font-size:13px;line-height:1.6;">
              ${escapeHtml(footer ?? frame.account)}<br />
              ${links.map(([label, path]) => `<a href="${normalizedAppUrl}${path}" style="color:${MUTED};">${escapeHtml(label)}</a>`).join(" · ")}
            </p>
          </td>
        </tr>
      </table>
      <!--[if mso]></td></tr></table><![endif]-->
    </td>
  </tr>
</table>
</body>
</html>`
}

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
