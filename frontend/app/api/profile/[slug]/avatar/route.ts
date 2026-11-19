import { NextResponse } from "next/server"
import { getPublicProfileAvatarSource } from "@/lib/profile-avatar-source"
import { fetchDiscordAvatar } from "@/lib/avatar-proxy"

type AvatarDeps = {
  loadProfile?: (slug: string) => ReturnType<typeof getPublicProfileAvatarSource>
  fetchImpl?: Parameters<typeof fetchDiscordAvatar>[1]
}

const notFound = () => NextResponse.json({ error: "not_found" }, { status: 404, headers: { "Cache-Control": "no-store" } })

// Avatar of a public profile, fetched by our server so visitors do not
// contact Discord (review H4). The image URL comes only from the stored
// profile; private profiles answer 404. The lookup reads only visibility and
// avatar URL and never writes (security review S1).
export const createProfileAvatarHandler = (deps: AvatarDeps = {}) => {
  const loadProfile = deps.loadProfile ?? ((slug: string) => getPublicProfileAvatarSource(slug))
  const fetchImpl = deps.fetchImpl ?? (fetch as unknown as Parameters<typeof fetchDiscordAvatar>[1])

  return async (_: Request, { params }: { params: Promise<{ slug: string }> }) => {
    const { slug } = await params
    const safeSlug = slug?.trim()
    if (!safeSlug || safeSlug.length > 100) return notFound()

    const profile = await loadProfile(safeSlug)
    if (!profile || "restricted" in profile) return notFound()

    const image = await fetchDiscordAvatar((profile as { avatarUrl?: string | null }).avatarUrl, fetchImpl)
    if (!image) return notFound()

    return new NextResponse(Buffer.from(image.body), {
      status: 200,
      headers: {
        "Content-Type": image.contentType,
        "Content-Length": String(image.body.byteLength),
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": "default-src 'none'",
      },
    })
  }
}

export const GET = createProfileAvatarHandler()
