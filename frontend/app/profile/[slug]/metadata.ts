import { orEmpty } from "@/lib/community/core"
import { profilePage } from "@/lib/community/profile-page"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"
import { buildProfileAvatarUrl, buildProfileSeoDescription } from "./profile-utils"

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const slug = decodeURIComponent((await params).slug)
  const [text, page] = await Promise.all([getText(), orEmpty(profilePage(slug), null)])
  if (!page || page.hidden) return buildPageMetadata({ title: text({ en: "Profile | VectoBeat", de: "Profil | VectoBeat" }), description: "", path: `/profile/${slug}`, noindex: true })
  const { profile } = page
  return buildPageMetadata({
    title: `${profile.displayName} (@${profile.handle}) | VectoBeat`,
    description: buildProfileSeoDescription(profile),
    path: `/profile/${profile.handle}`,
    image: profile.avatarUrl ? { url: buildProfileAvatarUrl(profile.handle), alt: profile.displayName, width: 128, height: 128 } : undefined,
    noindex: !page.inSearch,
    language: text.language,
    oneLanguage: true,
  })
}
