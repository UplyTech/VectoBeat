/** Paragraphs, lists and tables. */
import Link from "next/link"
import type { ReactNode } from "react"
import { tokenizeInline } from "@/lib/legal/inline"
import type { LegalBlock } from "@/lib/legal/types"

const Inline = ({ text }: { text: string }) => {
  const nodes: ReactNode[] = []
  text.split("\n").forEach((line, lineIndex) => {
    if (lineIndex > 0) nodes.push(<br key={`br-${lineIndex}`} />)
    tokenizeInline(line).forEach((token, index) => {
      const key = `${lineIndex}-${index}`
      if (token.kind === "text") nodes.push(token.value)
      else if (token.kind === "bold") nodes.push(<strong key={key}>{token.value}</strong>)
      else if (token.kind === "open")
        nodes.push(
          <mark key={key} data-legal-open="true" className="rounded bg-amber-300 px-1 font-semibold text-black">
            {token.value}
          </mark>,
        )
      else if (token.href.startsWith("/"))
        nodes.push(
          <Link key={key} href={token.href} className="text-primary underline underline-offset-2 hover:no-underline">
            {token.label}
          </Link>,
        )
      else
        nodes.push(
          <a
            key={key}
            href={token.href}
            className="text-primary underline underline-offset-2 hover:no-underline"
            {...(token.href.startsWith("https://") ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          >
            {token.label}
          </a>,
        )
    })
  })
  return <>{nodes}</>
}

export const Block = ({ block }: { block: LegalBlock }) => {
  if (block.type === "p")
    return (
      <p className="leading-relaxed text-foreground/80">
        <Inline text={block.text} />
      </p>
    )
  if (block.type === "ul")
    return (
      <ul className="list-disc space-y-2 pl-6 leading-relaxed text-foreground/80">
        {block.items.map((item, index) => (
          <li key={index}>
            <Inline text={item} />
          </li>
        ))}
      </ul>
    )
  return (
    <div tabIndex={0} role="group" aria-label={block.head.join(", ")} className="overflow-x-auto">
      <table className="w-full border-collapse text-left text-sm text-foreground/80">
        <thead>
          <tr>
            {block.head.map((cell) => (
              <th key={cell} scope="col" className="border-b border-border px-3 py-2 font-semibold text-foreground">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map((row, rowIndex) => (
            <tr key={rowIndex} className="align-top">
              {row.map((cell, cellIndex) => (
                <td key={cellIndex} className="border-b border-border/50 px-3 py-2">
                  <Inline text={cell} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
