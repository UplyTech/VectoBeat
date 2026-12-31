import { readFile } from "node:fs/promises"
import { pictureFile } from "@/lib/blog-pictures"

/** A picture of the blog. The name never changes its content, so browsers may keep it. */
export async function GET(_: Request, { params }: { params: Promise<{ name: string }> }) {
  const file = pictureFile((await params).name)
  const content = file && (await readFile(file.path).catch(() => null))
  if (!file || !content) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } })
  return new Response(new Uint8Array(content), {
    headers: { "Content-Type": file.type, "Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'" },
  })
}
