export const LONGEST_BODY = 64 * 1024

/** The text of a request, or null as soon as it is longer than allowed. */
export const readLimited = async (request: Request, longest = LONGEST_BODY): Promise<string | null> => {
  if (Number(request.headers.get("content-length") ?? 0) > longest) return null
  if (!request.body) return ""
  const parts: Uint8Array[] = []
  let size = 0
  const reader = request.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return Buffer.concat(parts).toString("utf8")
    size += value.byteLength
    if (size > longest) {
      await reader.cancel().catch(() => undefined)
      return null
    }
    parts.push(value)
  }
}
