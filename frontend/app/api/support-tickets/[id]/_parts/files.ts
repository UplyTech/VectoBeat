/** Files of an answer. */
import { NextResponse } from "next/server"
import { extensionOf, FILE_TYPES, refuseFile, safeFileName } from "@/lib/team/files"

const FILES_AT_ONCE = 5

/** The check in the browser is only a courtesy. What may be kept is decided here. */
export const readAttachments = async (body: FormData) => {
  const attachments: Array<{ name: string; type: string; size: number; content: string }> = []

  for (const [key, value] of body.entries()) {
    if (value instanceof File && key.startsWith("attachment_")) {
      const name = safeFileName(value.name)
      const refused = attachments.length >= FILES_AT_ONCE ? "count" : refuseFile(name, value.size)
      if (refused) return { attachments: [], refused: NextResponse.json({ error: `attachment_${refused}`, name }, { status: 400 }) }
      const buffer = Buffer.from(await value.arrayBuffer())
      attachments.push({
        name,
        type: FILE_TYPES.get(extensionOf(name))!,
        size: value.size,
        content: buffer.toString("base64"),
      })
    }
  }

  return { attachments, refused: null }
}
