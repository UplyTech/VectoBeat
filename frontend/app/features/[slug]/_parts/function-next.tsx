/** What goes well with it. */
import type { PageText } from "@/lib/ui-language-server"
import { Words } from "@/components/site/words"
import type { SceneId } from "@/components/blog/scenes"
import { Head, SceneTile } from "@/components/site/blocks"
import type { PublicArticle } from "@/lib/blog/public"
import { findFunction } from "@/lib/functions"

export const FunctionNext = ({ text, others, reading, entry }: {
  text: PageText
  others: NonNullable<ReturnType<typeof findFunction>>[]
  reading: PublicArticle[]
  entry: NonNullable<ReturnType<typeof findFunction>>
}) => (
  <section className="wrap pb-24">
    <Head title={text({ en: "Goes well with it", de: "Passt gut dazu" })} />
    <ul className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
      {others.map((one) => <li key={one.slug}><SceneTile href={`/features/${one.slug}`} scene={one.scene} title={text(one.name)} body={text(one.tile)} className="h-full" /></li>)}
    </ul>
    {reading.length > 0 && (
      <>
        <h2 className="mt-20 text-3xl font-extrabold sm:text-4xl"><Words>{text({ en: "From the blog", de: "Aus dem Blog" })}</Words></h2>
        <ul className="mt-7 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {reading.map((article) => <li key={article.slug}><SceneTile href={`/blog/${article.slug}`} scene={(article.picture ?? entry.scene) as SceneId} title={article.title} body={article.excerpt} className="h-full" /></li>)}
        </ul>
      </>
    )}
  </section>
)
