"use client"

/** File, state and send. */
import { T } from "@/components/site/t"
import { FILE_TYPES } from "@/lib/team/files"
import { useText, useTr } from "@/lib/ui-language"
import type { Dispatch, SetStateAction, ChangeEvent } from "react"
import { memberTicketStatusOptions } from "@/lib/ticket-status"

export const ReplyTools = ({ attachmentInputKey, handleAttachmentChange, replyStatus, setReplyStatus, currentTicketStatus, canReply, replying }: {
  attachmentInputKey: number
  handleAttachmentChange: (event: ChangeEvent<HTMLInputElement>) => Promise<void>
  replyStatus: string
  setReplyStatus: Dispatch<SetStateAction<string>>
  currentTicketStatus: string
  canReply: boolean
  replying: boolean
}) => {
  const text = useText()
  const tr = useTr()

  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
      <div className="flex flex-1 flex-wrap gap-3">
        <label
          htmlFor="ticket-attachments"
          className="btn btn-sm btn-line"
        >
          <T>Attach files</T>
        </label>
        <input
          key={attachmentInputKey}
          id="ticket-attachments"
          type="file"
          multiple
          accept={[...FILE_TYPES.keys()].map((ending) => `.${ending}`).join(",")}
          className="hidden"
          onChange={handleAttachmentChange} />
        <p className="text-sm text-foreground/60">
          {text({ en: "Up to 5 files of 10 MB each: pictures, PDF, text, CSV or JSON. We check them before they reach support.", de: "Bis zu 5 Dateien mit je 10 MB: Bilder, PDF, Text, CSV oder JSON. Wir prüfen sie, bevor sie beim Support ankommen." })}
        </p>
        <select aria-label={tr("Status")}
          value={replyStatus}
          onChange={(event) => setReplyStatus(event.target.value)}
          className="field"
        >
          {memberTicketStatusOptions(currentTicketStatus).map((option) => (
            <option key={option.value} value={option.value}>
              {tr(option.label)}
            </option>
          ))}
        </select>
      </div>
      <button
        type="submit"
        disabled={!canReply}
        className="btn btn-sm btn-flow disabled:opacity-60"
      >
        <T>{replying ? "Sending..." : "Send reply"}</T>
      </button>
    </div>
  )
}
