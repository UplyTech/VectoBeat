import { PageHeader } from "@/components/site/page-header"
import { getText } from "@/lib/ui-language-server"
import { buildBlogOverviewMetadata } from "./metadata"
import Navigation from "@/components/navigation"
import Footer from "@/components/footer"
import Link from "next/link"
import { headers } from "next/headers"
import { getBlogPosts } from "@/lib/db"
import { NewsletterSignup } from "@/components/newsletter-signup"
import Script from "next/script"
import { apiClient } from "@/lib/api-client"

export const dynamic = "force-dynamic"
export const metadata = buildBlogOverviewMetadata()


const getBaseUrl = (runtimeOrigin?: string | null) => {
  const candidates = [
    process.env.NEXT_PUBLIC_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
    runtimeOrigin,
    "http://localhost:3000",
  ].filter(Boolean) as string[]

  for (const candidate of candidates) {
    try {
      const parsed = new URL(candidate)
      if (!parsed.protocol.startsWith("http")) continue
      return `${parsed.protocol}//${parsed.host}`
    } catch {
      continue
    }
  }

  return "https://vectobeat.uplytech.de"
}

const getRuntimeOrigin = async () => {
  const headersList = await headers()
  const host = headersList.get("x-forwarded-host") ?? headersList.get("host")
  if (!host) return null
  const isLocal = host.includes("localhost") || host.startsWith("127.") || host.startsWith("0.0.0.0")
  const protocol = headersList.get("x-forwarded-proto") ?? (isLocal ? "http" : "https")
  return `${protocol}://${host}`
}

export default async function BlogPage() {
  const runtimeOrigin = await getRuntimeOrigin()
  const baseUrl = getBaseUrl(runtimeOrigin)
  let posts = await getBlogPosts()

  try {
    const payload = await apiClient<any>(`${baseUrl}/api/blog`, {
      next: { revalidate: 60 },
    })
    if (Array.isArray(payload?.posts)) {
      posts = payload.posts
    }
  } catch (error) {
    console.error("[VectoBeat] Failed to load blog posts via API:", error)
  }

  const text = await getText()
  const [latest, ...older] = posts
  const slugOf = (post: (typeof posts)[number]) => encodeURIComponent(post.slug?.trim() || String(post.id ?? ""))
  const dateOf = (post: (typeof posts)[number]) =>
    new Date(post.publishedAt).toLocaleDateString(text.language === "de" ? "de-DE" : "en-GB", { day: "numeric", month: "long", year: "numeric" })

  return (
    <div className="overflow-x-clip">
      <Navigation />
      <main>
        <PageHeader
          object="bubble"
          title="Blog"
          intro={text({ en: "Guides you can follow in ten minutes, and what changed in the bot.", de: "Anleitungen für zehn Minuten und was sich am Bot geändert hat." })}
        />

        {latest ? (
          <section className="wrap">
            <Link href={`/blog/${slugOf(latest)}`} className="group grid gap-6 rounded-2xl border border-border bg-card p-6 transition-colors hover:border-primary sm:p-10 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <span>
                <span className="text-foreground/60">
                  {latest.category} · {dateOf(latest)}
                </span>
                <span className="font-display mt-3 block max-w-[24ch] text-3xl font-extrabold leading-[1.05] transition-colors group-hover:text-primary sm:text-5xl">{latest.title}</span>
                <span className="mt-4 block max-w-[62ch] text-lg text-foreground/70">{latest.excerpt}</span>
              </span>
              <span className="btn btn-flow">{text({ en: "Read", de: "Lesen" })}</span>
            </Link>
            {older.length > 0 && (
              <ul className="mt-12 border-t border-border">
                {older.map((post) => (
                  <li key={post.id} className="border-b border-border">
                    <Link href={`/blog/${slugOf(post)}`} className="group grid gap-x-8 gap-y-1.5 py-6 md:grid-cols-[190px_minmax(0,1fr)]">
                      <span className="text-foreground/60">
                        {dateOf(post)}
                        <span className="block">{post.category}</span>
                      </span>
                      <span>
                        <span className="block text-2xl font-semibold transition-colors group-hover:text-primary">{post.title}</span>
                        <span className="mt-1.5 block max-w-[64ch] text-lg text-foreground/70">{post.excerpt}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <p className="wrap text-lg text-foreground/70">{text({ en: "The first article is being written.", de: "Der erste Artikel entsteht gerade." })}</p>
        )}

        <section className="wrap pt-24">
          <NewsletterSignup />
        </section>
      </main>
      <Footer />
    </div>
  )
}
