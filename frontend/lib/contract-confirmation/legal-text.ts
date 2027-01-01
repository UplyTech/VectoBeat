/** Legal texts without formatting. */
import type { LegalDocument } from "../legal/types"

/**
 * § 312f Abs. 2 BGB: after the contract is concluded the customer gets a
 * confirmation on a durable medium within a reasonable time, at the latest
 * before the service starts, with the content of the contract and the
 * information of Art. 246a EGBGB (here: terms and withdrawal notice). Sent
 * from the Stripe webhook after checkout.session.completed, once per
 * subscription (marker in the subscription metadata). The terms and the
 * withdrawal notice go along as text attachments in the version valid at the
 * time of the order.
 */

export const CONFIRMATION_MARKER = "contractConfirmationSentAt"

const SITE = "https://vectobeat.uplytech.de"

/** Legal document as plain text: links become "label (URL)", bold marks are dropped. */
export const legalPlainText = (doc: LegalDocument): string => {
  const inline = (text: string) =>
    text
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_m, label: string, href: string) => {
        const url = href.startsWith("/") ? `${SITE}${href}` : href.replace(/^mailto:/, "")
        return label === url || href.endsWith(label) ? label : `${label} (${url})`
      })
      .replace(/\*\*([^*]+)\*\*/g, "$1")
  const out: string[] = [doc.title, ...(doc.lead ? [inline(doc.lead)] : []), `Stand / Last updated: ${doc.updated}`, ""]
  for (const section of doc.sections) {
    out.push(section.title, "")
    for (const block of section.blocks) {
      if (block.type === "p") out.push(inline(block.text), "")
      else if (block.type === "ul") out.push(...block.items.map((item) => `- ${inline(item)}`), "")
      else out.push(block.head.join(" | "), ...block.rows.map((row) => row.map(inline).join(" | ")), "")
    }
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n"
}
