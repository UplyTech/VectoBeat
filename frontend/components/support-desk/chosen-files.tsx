"use client"

/** Files before they are sent. */
import { T } from "@/components/site/t"
import type { AttachmentPreview } from "./types"
import { isImageType, isVideoType, isAudioType, isPdfType, isTextType } from "./files"
import { ChosenFile } from "./chosen-file"

export const ChosenFiles = ({ attachmentPreviews, handleRemoveAttachment, scanInProgress, hasBlockedAttachment }: {
  attachmentPreviews: AttachmentPreview[]
  handleRemoveAttachment: (id: string) => void
  scanInProgress: boolean
  hasBlockedAttachment: boolean
}) => (
  <div className="space-y-2 border border-border/40 bg-card p-3 rounded-lg">
    {attachmentPreviews.map((preview) => {
      const image = isImageType(preview.type)
      const video = isVideoType(preview.type)
      const audio = isAudioType(preview.type)
      const pdf = isPdfType(preview.type)
      const text = isTextType(preview.type)
      const showContent = preview.status !== "blocked"
      const statusLabel = preview.status === "ready"
        ? "Ready to send"
        : preview.status === "blocked"
          ? preview.error || "Blocked by scan"
          : "Scanning for threats…"
      const statusTone = preview.status === "ready"
        ? "bg-green-500/10 text-green-400"
        : preview.status === "blocked"
          ? "bg-red-500/10 text-destructive"
          : "bg-amber-500/10 text-amber-400"
      return (
        <ChosenFile key={preview.id}
          {...{
            preview, showContent, image, video, audio, pdf, text, statusTone, statusLabel,
            handleRemoveAttachment,
          }} />
      )
    })}
    {scanInProgress && (
      <p className="text-sm text-foreground/60"><T>Hold tight—attachments are finishing their security scan.</T></p>
    )}
    {hasBlockedAttachment && (
      <p className="text-sm text-destructive">
        <T>Remove blocked files before sending your update.</T>
      </p>
    )}
  </div>
)
