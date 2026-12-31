import Image from "next/image"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArticleText, headingsOf } from "@/components/blog/article-text"
import { ArticleSong, Contents } from "@/components/blog/margin"
import { SCENES, sceneOf } from "@/components/blog/scenes"
import { minutesOf, Story, StoryPicture } from "@/components/blog/story"
import { AUTHOR_WORDS, CATEGORY_WORDS, MUSIC } from "@/components/blog/words"
import { BlogViewTracker } from "@/components/blog-view-tracker"
import { ArticleTalk } from "@/components/community/article-talk"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { articleLanguage } from "@/lib/blog/articles"
import { publicArticle, publicArticles } from "@/lib/blog/public"
import { listComments } from "@/lib/community/comments"
import { orEmpty } from "@/lib/community/core"
import { getViewer } from "@/lib/community/viewer"
import { getBlogReactionForUser, getBlogReactions } from "@/lib/db"
import { addressIn, breadcrumbs, jsonLd } from "@/lib/json-ld"
import { siteUrl } from "@/lib/seo"
import { sharePictureUrl } from "@/lib/share-picture"
import { getText } from "@/lib/ui-language-server"
import { sanitizeSlug } from "@/lib/utils"
import { buildBlogPostMetadata, defaultBlogPostMetadata } from "./metadata"

type Props = { params: Promise<{ slug: string }> }

export const dynamic = "force-dynamic"

export async function generateMetadata({ params }: Props) {
  const slug = sanitizeSlug((await params).slug)
  const { language } = await getText()
  const article = await publicArticle(slug, language).catch(() => null)
  return article ? buildBlogPostMetadata({ title: article.title, excerpt: article.excerpt, slug: article.slug, image: article.image ?? null, language, publishedAt: article.publishedAt, oneLanguage: article.source === "own" }) : defaultBlogPostMetadata(slug)
}

export default async function BlogPostPage({ params }: Props) {
  const slug = sanitizeSlug((await params).slug)
  const [text, viewer] = await Promise.all([getText(), getViewer()])
  const article = await publicArticle(slug, text.language)
  if (!article) notFound()

  const [all, comments, counts, vote] = await Promise.all([
    publicArticles(text.language),
    orEmpty((async () => listComments(article.slug, viewer?.id ?? null))(), []),
    getBlogReactions(article.slug),
    viewer ? getBlogReactionForUser(article.slug, viewer.id) : null,
  ])
  const others = all.filter((entry) => entry.slug !== article.slug)
  const next = [...others.filter((entry) => entry.category === article.category), ...others.filter((entry) => entry.category !== article.category)].slice(0, 3)
  const wall = SCENES[sceneOf(article.picture)]
  const headings = headingsOf(article.content)
  const about = CATEGORY_WORDS[article.category]
  const song = article.music ? MUSIC[article.music] : null
  const date = new Date(article.publishedAt).toLocaleDateString(text.locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" })

  const path = `/blog/${encodeURIComponent(article.slug)}`
  const publisher = { "@type": "Organization", name: "VectoBeat", url: siteUrl, logo: `${siteUrl}/logo.png` }
  const structuredData = [
    {
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: article.title,
      description: article.excerpt,
      datePublished: article.publishedAt,
      image: new URL(article.image ?? sharePictureUrl(path, article.title), siteUrl).toString(),
      ...(article.source === "plan" && { inLanguage: articleLanguage(text.language) }),
      author: publisher,
      publisher,
      mainEntityOfPage: addressIn(path, text.language),
    },
    breadcrumbs(text.language, [["VectoBeat", "/"], [text({ en: "B-Side", de: "B-Seite" }), "/blog"], [article.title, path]]),
  ]

  return (
    <div className="overflow-x-clip">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(structuredData)} />
      <BlogViewTracker identifier={article.slug} />
      <Navigation />
      <main>
        <header className="pt-16" style={{ background: wall.ground }}>
          <StoryPicture article={article} priority sizes="100vw" className="max-h-[74svh] min-h-64 w-full object-[50%_40%] max-sm:aspect-[4/3] sm:aspect-video" />
        </header>

        <div className="reading">
          <div className="wrap relative">
            <div className="relative -mt-14 max-w-[58rem] bg-[#4a2494] p-6 text-white shadow-[0_22px_50px_rgba(8,2,20,.42)] sm:-mt-28 sm:p-10 lg:-rotate-[0.7deg]">
              <p className="font-medium"><Link href="/blog" className="underline underline-offset-4">{text({ en: "B-Side", de: "B-Seite" })}</Link>{about && `, ${text(about)}`}</p>
              <h1 className="mt-3 text-[2.1rem] font-extrabold leading-[1.04] [overflow-wrap:anywhere] sm:text-6xl">{article.title}</h1>
              <p className="mt-5 max-w-[56ch] text-xl leading-snug sm:text-2xl">{article.excerpt}</p>
              <p className="mt-6 flex items-center gap-3 font-medium">
                <Image src={article.author === "skull" ? "/og/skull.png" : "/logo.png"} alt="" width={56} height={56} className="size-12 rounded-full bg-[#2a1156] object-contain p-1" />
                {text(AUTHOR_WORDS[article.author] ?? { en: article.author })}, {date}, {minutesOf(article.minutes, text)}
              </p>
            </div>

            <div className="grid gap-x-16 gap-y-10 pb-20 pt-12 sm:pt-16 lg:grid-cols-[minmax(0,44rem)_15rem] lg:justify-between lg:pb-28">
              <div className="order-first space-y-9 lg:order-last">
                <div className="space-y-9 lg:sticky lg:top-24">
                  {song && <ArticleSong id={song} />}
                  <div className="max-lg:hidden"><Contents headings={headings} /></div>
                </div>
              </div>
              <article id="article-text" className="min-w-0"><ArticleText content={article.content} language={text.language} /></article>
            </div>
          </div>
        </div>

        {next.length > 0 && (
          <section className="bg-[#2a1156] py-16 text-white sm:py-24">
            <div className="wrap">
              <h2 className="text-4xl font-extrabold sm:text-6xl">{text({ en: "Turn the record over", de: "Dreh die Platte um" })}</h2>
              <div className="mt-10 grid gap-x-9 gap-y-12 md:grid-cols-3">{next.map((entry) => <Story key={entry.slug} article={entry} text={text} />)}</div>
            </div>
          </section>
        )}
        <div className="px-5 pb-24"><ArticleTalk article={article.slug} signedIn={Boolean(viewer)} comments={comments} counts={counts} vote={vote} /></div>
      </main>
      <Footer />
    </div>
  )
}
