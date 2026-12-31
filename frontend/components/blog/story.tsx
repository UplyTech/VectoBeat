import Link from "next/link"
import type { Words } from "@/lib/i18n/translate"
import { cn } from "@/lib/utils"
import { Cover } from "./cover"
import { Scene } from "./scene"
import { sceneOf } from "./scenes"
import type { ArticleCard } from "./types"
import { CATEGORY_WORDS } from "./words"

type Text = (_words: Words) => string
export const linkOf = (article: { slug: string }) => `/blog/${encodeURIComponent(article.slug)}`
export const minutesOf = (minutes: number, text: Text) => (minutes === 1 ? text({ en: "1 minute", de: "1 Minute" }) : text({ en: `${minutes} minutes`, de: `${minutes} Minuten` }))

/** The picture of an article: its scene, a picture that the team uploaded, or its drawn sleeve. */
export function StoryPicture({ article, className, sizes, priority }: { article: Pick<ArticleCard, "slug" | "picture" | "image">; className?: string; sizes?: string; priority?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element -- the team may link to any address
  if (article.image) return <img src={article.image} alt="" className={cn("object-cover", className)} />
  if (article.picture) return <Scene id={sceneOf(article.picture)} className={className} sizes={sizes} priority={priority} />
  return <Cover seed={article.slug} className={className} />
}

/** An article with picture. `big` is for the first one in a row. */
export function Story({ article, text, big, className }: { article: ArticleCard; text: Text; big?: boolean; className?: string }) {
  const about = CATEGORY_WORDS[article.category]
  return (
    <Link href={linkOf(article)} className={cn("group block", big && "lg:flex lg:flex-col", className)}>
      {/* The big one is as tall as the two beside it. */}
      <span className={cn("block overflow-hidden rounded-[3px]", big && "lg:min-h-0 lg:flex-1")}><StoryPicture article={article} sizes={big ? "(min-width: 1024px) 760px, 100vw" : "(min-width: 1024px) 420px, 100vw"} className={cn("aspect-video w-full transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none", big && "lg:aspect-auto lg:h-full lg:min-h-[24rem]")} /></span>
      <span className={cn("font-display mt-5 block font-extrabold leading-[1.06] group-hover:underline group-hover:decoration-[3px] group-hover:underline-offset-4", big ? "text-3xl sm:text-5xl" : "text-2xl")}>{article.title}</span>
      <span className={cn("mt-2.5 block opacity-80", big ? "max-w-[56ch] text-xl" : "text-lg")}>{article.excerpt}</span>
      <span className="mt-3 block opacity-70">{about ? `${text(about)}, ` : ""}{minutesOf(article.minutes, text)}</span>
    </Link>
  )
}
