import Link from "next/link"
import { cn } from "@/lib/utils"
import { Cover } from "./cover"
import type { ArticleCard } from "./types"

/** An article as a record: the sleeve stands there, the record looks out and comes further when somebody reaches for it. */
export function SleeveCard({ article, note, className, soon }: { article: Pick<ArticleCard, "slug" | "title">; note: string; className?: string; soon?: boolean }) {
  const inside = (
    <>
      <span className="relative block aspect-square">
        <span aria-hidden className={cn("absolute inset-[4%] rounded-full bg-[radial-gradient(circle,#ff8a1e_0_16%,#0b0612_16.5%_17.5%,#1c1424_18%_46%,#0b0612_47%_100%)] transition-transform duration-300 ease-out group-hover:translate-x-[26%] group-focus-visible:translate-x-[26%] motion-reduce:transition-none", soon ? "translate-x-0" : "translate-x-[10%]")} />
        <span className={cn("absolute inset-0 overflow-hidden rounded-[3px] shadow-[0_14px_26px_rgba(0,0,0,.45)]", soon && "opacity-60 saturate-50")}><Cover seed={article.slug} className="size-full" /></span>
      </span>
      <span className="mt-4 block pr-[12%] text-lg font-semibold leading-snug group-hover:underline group-hover:decoration-2 group-hover:underline-offset-4">{article.title}</span>
      <span className="mt-1 block opacity-70">{note}</span>
    </>
  )
  return soon ? <div className={className}>{inside}</div> : <Link href={`/blog/${encodeURIComponent(article.slug)}`} className={cn("group block pr-[10%]", className)}>{inside}</Link>
}
