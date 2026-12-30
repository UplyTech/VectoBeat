import { ClosingCta } from "@/components/site/closing-cta"
import { getText } from "@/lib/ui-language-server"
import { blogPost, blogPosts } from "@/lib/public-data"
import { notFound } from "next/navigation"
import Image from "next/image"
import Link from "next/link"
import { buildBlogPostMetadata, defaultBlogPostMetadata } from "./metadata"
import { sanitizeSlug, resolveParams } from "@/lib/utils"
import { ArticleTalk } from "@/components/community/article-talk"
import { listComments } from "@/lib/community/comments"
import { orEmpty } from "@/lib/community/core"
import { getViewer } from "@/lib/community/viewer"
import { getBlogReactionForUser, getBlogReactions } from "@/lib/db"
import { readingTime } from "@/lib/reading-time"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import rehypeRaw from "rehype-raw"
import remarkBreaks from "remark-breaks"
import { BlogViewTracker } from "@/components/blog-view-tracker"

type BlogPageParams = { params: Promise<{ slug: string }> | { slug: string } }

export async function generateMetadata({ params }: BlogPageParams) {
  const { slug } = await resolveParams(params)
  const sanitizedSlug = sanitizeSlug(slug)

  try {
    const post = await blogPost(sanitizedSlug)

    if (!post) {
      return defaultBlogPostMetadata(sanitizedSlug)
    }

    return buildBlogPostMetadata({
      title: post.title,
      excerpt: post.excerpt,
      slug: post.slug ?? post.id,
      image: post.image ?? null,
    })
  } catch {
    return defaultBlogPostMetadata(sanitizedSlug)
  }
}

export default async function BlogPostPage({ params }: BlogPageParams) {
  const { slug } = await resolveParams(params)
  const sanitizedSlug = sanitizeSlug(slug)
  const post = await blogPost(sanitizedSlug)

  if (!post) {
    notFound()
  }

  const allPosts = await blogPosts()
  const otherPosts = allPosts.filter((p) => p.id !== post.id).slice(0, 3)

  const [text, viewer] = await Promise.all([getText(), getViewer()])
  const [comments, counts, vote] = await Promise.all([orEmpty((async () => listComments(post.slug, viewer?.id ?? null))(), []), getBlogReactions(post.slug), viewer ? getBlogReactionForUser(post.slug, viewer.id) : null])
  const dateOf = (value: string | Date) => new Date(value).toLocaleDateString(text.locale, { day: "numeric", month: "long", year: "numeric" })

  return (
    <div>
      <BlogViewTracker identifier={post.id} />
      <Navigation />
      <main className="wrap pt-28 md:pt-36">
        <article className="mx-auto max-w-[760px]">
          <Link href="/blog" className="text-foreground/60 hover:text-primary">
            ← Blog
          </Link>
          <h1 className="mt-5 text-4xl font-extrabold sm:text-6xl">{post.title}</h1>
          <p className="mt-5 flex flex-wrap gap-x-4 gap-y-1 text-foreground/60">
            <span>{post.author}</span>
            <span>{dateOf(post.publishedAt)}</span>
            {post.readTime && <span>{readingTime(post.readTime, text)}</span>}
            <span>{text({ en: `${(post.views ?? 0).toLocaleString(text.locale)} views`, de: `${(post.views ?? 0).toLocaleString(text.locale)} Aufrufe` })}</span>
          </p>
          {post.image && <Image src={post.image} alt="" className="mt-10 h-auto w-full rounded-xl" width={800} height={450} priority />}
          <div className="prose prose-lg prose-invert mt-10 max-w-none prose-headings:font-display prose-headings:font-extrabold prose-a:text-primary prose-pre:border prose-pre:border-border prose-pre:bg-card">
            <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} rehypePlugins={[rehypeRaw]}>
              {post.content}
            </ReactMarkdown>
          </div>
        </article>
        <ArticleTalk article={post.slug} signedIn={Boolean(viewer)} comments={comments} counts={counts} vote={vote} />

        {otherPosts.length > 0 && (
          <aside className="mx-auto max-w-[760px] pt-20">
            <h2 className="text-3xl font-extrabold">{text({ en: "Read on", de: "Weiterlesen" })}</h2>
            <ul className="mt-5 border-t border-border">
              {otherPosts.map((entry) => (
                <li key={entry.id} className="border-b border-border">
                  <Link href={`/blog/${entry.slug}`} className="group block py-4">
                    <span className="block text-xl font-semibold group-hover:text-primary">{entry.title}</span>
                    <span className="text-foreground/60">{dateOf(entry.publishedAt)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </main>
      <ClosingCta title={text({ en: "Read enough? Listen.", de: "Genug gelesen. Hör rein." })} object="headphones" />
      <Footer />
    </div>
  )
}
