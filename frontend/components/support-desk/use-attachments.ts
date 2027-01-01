/** Files of an answer: chosen, checked and removed. */
import { refuseFile } from "@/lib/team/files"
import { useText } from "@/lib/ui-language"
import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react"
import type { AttachmentPreview } from "./types"
import { performAttachmentScan, isTextType } from "./files"

export const useAttachments = () => {
  const text = useText()

  const [replyAttachments, setReplyAttachments] = useState<Array<{ id: string; file: File }>>([])
  const [attachmentPreviews, setAttachmentPreviews] = useState<AttachmentPreview[]>([])
  const [attachmentInputKey, setAttachmentInputKey] = useState(0)
  const attachmentPreviewRef = useRef<AttachmentPreview[]>([])
  useEffect(() => {
    attachmentPreviewRef.current = attachmentPreviews
  }, [attachmentPreviews])

  useEffect(() => {
    return () => {
      attachmentPreviewRef.current.forEach((preview) => {
        URL.revokeObjectURL(preview.url)
      })
    }
  }, [])

  const handleAttachmentChange = useCallback(async (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? [])
    if (!files.length) return

    for (const file of files) {
      const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`
      const url = URL.createObjectURL(file)
      setAttachmentPreviews((prev) => [
        ...prev,
        {
          id,
          name: file.name,
          size: file.size,
          type: file.type,
          url,
          status: "scanning",
          textContent: null,
          warnings: [],
        },
      ])

      try {
        const refused = refuseFile(file.name, file.size)
        if (refused) throw new Error(refused === "size" ? text({ en: "Larger than 10 MB", de: "Größer als 10 MB" }) : text({ en: "We do not take this kind of file", de: "Diese Art von Datei nehmen wir nicht an" }))
        const scanResult = await performAttachmentScan(file)
        if (scanResult.allowed) {
          setAttachmentPreviews((prev) =>
            prev.map((item) =>
              item.id === id
                ? {
                    ...item,
                    status: "ready",
                    error: undefined,
                    type: scanResult.mime,
                    textContent: scanResult.textPreview ?? (isTextType(scanResult.mime) ? (item.textContent ?? null) : null),
                    warnings: scanResult.warnings ?? [],
                  }
                : item,
            ),
          )
          setReplyAttachments((prev) => [...prev, { id, file }])
        } else {
          setAttachmentPreviews((prev) =>
            prev.map((item) =>
              item.id === id ? { ...item, status: "blocked", error: scanResult.reason, warnings: scanResult.warnings ?? [] } : item,
            ),
          )
        }
      } catch (scanError) {
        setAttachmentPreviews((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  status: "blocked",
                  error: scanError instanceof Error ? scanError.message : "Attachment scan failed.",
                  warnings: [],
                }
              : item,
          ),
        )
      }
    }

    setAttachmentInputKey((value) => value + 1)
  }, [text])

  const handleRemoveAttachment = useCallback((id: string) => {
    setAttachmentPreviews((prev) => {
      const found = prev.find((item) => item.id === id)
      if (found) {
        URL.revokeObjectURL(found.url)
      }
      return prev.filter((item) => item.id !== id)
    })
    setReplyAttachments((prev) => prev.filter((item) => item.id !== id))
  }, [])

  return {
    attachmentPreviews, replyAttachments, setReplyAttachments, setAttachmentPreviews,
    setAttachmentInputKey, attachmentInputKey, handleAttachmentChange, handleRemoveAttachment,
  }
}
