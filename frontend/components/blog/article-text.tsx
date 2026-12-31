import type { ReactElement, ReactNode } from "react"
import Image from "next/image"
import Link from "next/link"
import ReactMarkdown, { type Components } from "react-markdown"
import remarkBreaks from "remark-breaks"
import remarkGfm from "remark-gfm"
import { saidCommands } from "@/lib/command-names"
import type { UiLanguage } from "@/lib/i18n/languages"
import { CopyCommand } from "./copy-command"
import { Scene } from "./scene"
import { sceneOf } from "./scenes"

const plainOf = (node: ReactNode): string => (typeof node === "string" ? node : Array.isArray(node) ? node.map(plainOf).join("") : node && typeof node === "object" && "props" in node ? plainOf((node as ReactElement<{ children?: ReactNode }>).props.children) : "")
export const anchorOf = (title: string) => title.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "")
/** The headings of an article, for the contents at its side. */
export const headingsOf = (content: string) => [...content.replace(/```[\s\S]*?```/g, "").matchAll(/^##\s+(.+)$/gm)].map((found) => ({ id: anchorOf(found[1].trim()), title: found[1].trim() }))

const SKULL = /^(Totenkopf|Skull):\s*/

/** Text of an article. Besides Markdown it knows `command` blocks, `shot:` and `scene:` pictures and hints of the skull. */
export function ArticleText({ content, language }: { content: string; language: UiLanguage }) {
  const parts: Components = {
    h2: ({ children }) => <h2 id={anchorOf(plainOf(children))}>{children}</h2>,
    a: ({ href = "", children }) => (href.startsWith("/") ? <Link href={href}>{children}</Link> : <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>),
    // A picture is a block of its own, so its paragraph goes.
    p: ({ children, node }) => (node?.children.length === 1 && node.children[0].type === "element" && node.children[0].tagName === "img" ? <>{children}</> : <p>{children}</p>),
    img: ({ src, alt = "" }) => {
      const address = typeof src === "string" ? src : ""
      const [kind, id] = address.split(":")
      const picture = kind === "scene" ? <Scene id={sceneOf(id)} className="aspect-video w-full" sizes="(min-width: 1024px) 800px, 100vw" />
        : kind === "shot" ? <Image src={`/shots/blog/${id}${language === "de" ? "-de" : ""}.webp`} alt="" width={1440} height={900} sizes="(min-width: 1024px) 800px, 100vw" className="h-auto w-full" />
        // eslint-disable-next-line @next/next/no-img-element -- the team may link to any address
        : <img src={address} alt="" loading="lazy" className="h-auto w-full" />
      return (
        <figure className="relative !my-12 lg:-mx-10">
          <div className="border-[10px] border-[#3b2270] bg-[#3b2270] shadow-[0_18px_40px_rgba(8,2,20,.42)]">{picture}</div>
          {alt && <figcaption className="mt-3 text-base opacity-75">{alt}</figcaption>}
        </figure>
      )
    },
    pre: ({ children }) => {
      const code = children as ReactElement<{ className?: string; children?: ReactNode }>
      const words = plainOf(code.props?.children).trim()
      if (code.props?.className === "language-command") return <div className="grid gap-2">{words.split("\n").map((line) => <CopyCommand key={line} command={line} />)}</div>
      return <pre tabIndex={0} className="overflow-x-auto rounded-lg bg-[#170a2e] p-5 font-mono text-base leading-relaxed text-[#f8e6c6]">{children}</pre>
    },
    blockquote: ({ children }) => {
      const words = plainOf(children).trim()
      if (!SKULL.test(words)) return <blockquote className="border-l-4 border-primary pl-6 text-[1.15em] font-medium">{children}</blockquote>
      return (
        <aside className="relative !my-10 flex items-center gap-5 rounded-2xl bg-[#3b1d78] py-6 pl-5 pr-7 text-white">
          <Image src="/og/happy.png" alt={language === "de" ? "Der Totenkopf sagt" : "The skull says"} width={110} height={140} className="-my-8 w-20 shrink-0 self-end sm:w-28" />
          <p className="font-medium">{words.replace(SKULL, "")}</p>
        </aside>
      )
    },
  }
  return (
    <div className="article-text text-[1.17rem] leading-[1.68]">
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} urlTransform={(url) => (/^(shot|scene):[a-z-]+$/.test(url) || /^(https?:\/\/|\/|#|mailto:)/.test(url) ? url : "")} components={parts}>{saidCommands(content, language)}</ReactMarkdown>
    </div>
  )
}
