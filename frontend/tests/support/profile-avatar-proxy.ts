/** What the tests "profile-avatar-proxy" share. */
import test from "node:test"
import { clearAvatarCache } from "@/lib/avatar-proxy"

export const AVATAR = "https://cdn.discordapp.com/avatars/123456789012345678/abcdef0123456789.png?size=1024"
export const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4])

export const fakeFetch = (options: { type?: string; body?: Uint8Array; length?: number; ok?: boolean } = {}) => {
  const calls: Array<{ url: string; init?: Record<string, unknown> }> = []
  const impl = async (url: string, init?: Record<string, unknown>) => {
    calls.push({ url, init })
    const body = options.body ?? PNG
    return {
      ok: options.ok ?? true,
      status: options.ok === false ? 404 : 200,
      headers: {
        get: (name: string) => {
          if (name === "content-type") return options.type ?? "image/png"
          if (name === "content-length") return String(options.length ?? body.byteLength)
          return null
        },
      },
      arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) as ArrayBuffer,
    }
  }
  return { impl, calls }
}

test.beforeEach(() => clearAvatarCache())
