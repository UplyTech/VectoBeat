"use client"

/** One message. */
import { T } from "@/components/site/t"
import type { TicketConversationEntry } from "./types"
import { formatDate } from "./words"
import { buildDataUrl, isImageType, isVideoType, isAudioType, isPdfType, isTextType, decodeTextFromBase64 } from "./files"
import { SentFile } from "./sent-file"

export const Message = ({ entry, alignmentClass, isMember, bubbleOffset, label, formatRoleLabel, tierLabel, attachments }: {
  entry: TicketConversationEntry
  alignmentClass: "justify-end pr-2" | "justify-start pl-2"
  isMember: boolean
  bubbleOffset: "ml-16" | "mr-16"
  label: string
  formatRoleLabel: (role?: string | null) => string
  tierLabel: string
  attachments: { name: string; type: string; size: number; content: string }[]
}) => (
  <div
    className={`flex ${alignmentClass}`}
  >
    <div
      className={`w-full max-w-2xl rounded-lg border px-4 py-3 space-y-2 ${isMember
          ? `border-border/40 bg-card/60 shadow-inner ${bubbleOffset}`
          : `border-primary/40 bg-primary/10 ${bubbleOffset}`}`}
    >
      <div
        className={`flex items-center justify-between text-sm text-foreground/60 ${isMember ? "pl-4" : "pr-4"}`}
      >
        <div className="flex items-center gap-2">
          <span className="font-semibold text-foreground"><T>{label}</T></span>
          {!isMember && (
            <span className="rounded-full bg-primary/15 px-2 py-0.5 text-sm font-semibold text-primary">
              {formatRoleLabel(entry.role)}
            </span>
          )}
          {isMember && (
            <span className="rounded-full bg-green-500/10 px-2 py-0.5 text-sm font-semibold text-green-400 capitalize">
              <T>{tierLabel || "free"} plan</T>
            </span>
          )}
        </div>
        <span>{formatDate(entry.createdAt)}</span>
      </div>
      <p
        className={`text-sm text-foreground/80 whitespace-pre-line ${isMember ? "pl-4" : "pr-4"}`}
      >
        {entry.body}
      </p>
      {!!attachments.length && (
        <div className={`space-y-1 ${isMember ? "pl-4" : "pr-4"}`}>
          <p className="text-sm text-foreground/60 font-medium"><T>Attachments</T></p>
          <div className="grid gap-3 sm:grid-cols-2">
            {attachments.map((file, index) => {
              const type = file.type || "application/octet-stream"
              const dataUrl = buildDataUrl(type, file.content)
              const image = isImageType(type)
              const video = isVideoType(type)
              const audio = isAudioType(type)
              const pdf = isPdfType(type)
              const text = isTextType(type)
              const textContent = text ? decodeTextFromBase64(file.content) : ""
              return (
                <SentFile key={`${entry.id}-attachment-${index}`}
                  {...{
                    index, image, dataUrl, file, video, audio, type, pdf, text, textContent,
                  }} />
              )
            })}
          </div>
        </div>
      )}
    </div>
  </div>
)
