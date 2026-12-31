"use client"

import ReactMarkdown from "react-markdown"
import remarkBreaks from "remark-breaks"
import remarkGfm from "remark-gfm"

/**
 * Text from GitHub. Anybody can write there, so no HTML gets through, and
 * pictures become links: loading them would tell their owner who reads along.
 */
export const IssueText = ({ children }: { children: string }) => (
  <div className="max-w-[76ch] space-y-3 break-words [&_blockquote]:border-l-2 [&_blockquote]:border-foreground/30 [&_blockquote]:pl-4 [&_blockquote]:text-foreground/70 [&_code]:break-words [&_code]:font-mono [&_code]:text-[0.92em] [&_code]:text-primary [&_h1]:font-sans [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:font-sans [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:font-sans [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-6 [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-black/40 [&_pre]:p-4 [&_pre]:text-sm [&_pre_code]:text-foreground/85 [&_table]:block [&_table]:overflow-x-auto [&_td]:border [&_td]:border-border [&_td]:px-3 [&_td]:py-1.5 [&_th]:border [&_th]:border-border [&_th]:px-3 [&_th]:py-1.5 [&_th]:text-left [&_ul]:list-disc [&_ul]:pl-6">
    <ReactMarkdown
      skipHtml
      remarkPlugins={[remarkGfm, remarkBreaks]}
      components={{
        a: ({ href, children: words }) => <Outside href={href}>{words}</Outside>,
        img: ({ src, alt }) => <Outside href={typeof src === "string" ? src : undefined}>{alt || "image"}</Outside>,
      }}
    >
      {children}
    </ReactMarkdown>
  </div>
)

const Outside = ({ href, children }: { href?: string; children: React.ReactNode }) =>
  href ? <a href={href} target="_blank" rel="noopener noreferrer nofollow" className="text-primary underline underline-offset-4">{children}</a> : <>{children}</>
