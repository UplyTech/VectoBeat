export const FILE_LIMIT = 10 * 1024 * 1024

/** Files the team can download. Everything that can run something stays out. */
export const FILE_TYPES = new Map([
  ["png", "image/png"],
  ["jpg", "image/jpeg"],
  ["jpeg", "image/jpeg"],
  ["gif", "image/gif"],
  ["webp", "image/webp"],
  ["pdf", "application/pdf"],
  ["txt", "text/plain"],
  ["log", "text/plain"],
  ["csv", "text/csv"],
  ["json", "application/json"],
])
export const extensionOf = (name: string) => /\.([a-z0-9]+)$/i.exec(name)?.[1].toLowerCase() ?? ""

/** Safe file name for a header and a folder. */
export const safeFileName = (name: string) =>
  name
     
    .replace(/[\u0000-\u001f\u007f"\\/:*?<>|\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "_")
    .replace(/^\.+/, "_")
    .trim()
    .slice(-120)
    // Half of an emoji at the cut would break the header.
    .toWellFormed() || "file"

/** Why a file is not kept, null when it is fine. */
export const refuseFile = (name: string, size: number): "type" | "size" | null => (!FILE_TYPES.has(extensionOf(name)) ? "type" : size > FILE_LIMIT ? "size" : null)

/** A download and nothing else: the browser neither shows nor runs it. */
export const fileResponse = ({ name, content }: { name: string; content: Uint8Array }) =>
  new Response(content as BodyInit, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename="${name.replace(/[^\x20-\x7e]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(name)}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "sandbox; default-src 'none'",
      "Cache-Control": "private, no-store",
    },
  })
