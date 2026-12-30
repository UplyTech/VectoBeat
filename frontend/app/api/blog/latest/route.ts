import { NextResponse, type NextRequest } from "next/server"
import { publicArticles } from "@/lib/blog/public"
import { requestLanguage } from "@/lib/email-language"

/** The newest article, for the hint in the Control Panel. */
export async function GET(request: NextRequest) {
  const [latest] = await publicArticles(requestLanguage(request))
  return NextResponse.json({ article: latest ? { slug: latest.slug, title: latest.title, publishedAt: latest.publishedAt } : null })
}
