"use client"

/** A file that was sent. */
import { T } from "@/components/site/t"
import { useTr } from "@/lib/ui-language"
import { formatFileSize } from "./words"

export const SentFile = ({ index, image, dataUrl, file, video, audio, type, pdf, text, textContent }: {
  index: number
  image: boolean
  dataUrl: string
  file: { name: string; type: string; size: number; content: string }
  video: boolean
  audio: boolean
  type: string
  pdf: boolean
  text: boolean
  textContent: string
}) => {
  const tr = useTr()

  return (
    <div
      className="space-y-2 rounded-lg border border-border/40 bg-card p-3 text-sm text-foreground/70"
    >
      <div className="border border-border/30 bg-card p-2 rounded-lg">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={dataUrl} alt={tr(file.name || "Attachment")} className="h-32 w-full rounded-md object-cover" />
        ) : video ? (
          <video controls src={dataUrl} className="h-32 w-full rounded-md bg-black/40" />
        ) : audio ? (
          <audio controls className="w-full">
            <source src={dataUrl} type={type} />
          </audio>
        ) : pdf ? (
          <iframe src={dataUrl} title={tr(file.name || "PDF attachment")} className="h-32 w-full rounded-md bg-white" />
        ) : text ? (
          <pre tabIndex={0} className="h-32 overflow-auto rounded-md bg-card/80 p-2 font-mono text-sm leading-relaxed text-foreground">
            {textContent || "Attachment content unavailable."}
          </pre>
        ) : (
          <p className="text-center text-sm text-foreground/60">
            <T>Preview unavailable. Use the buttons below to open the file.</T>
          </p>
        )}
      </div>
      <div className="flex items-center justify-between text-sm text-foreground/60">
        <span className="font-semibold text-foreground"><T>{file.name || `Attachment ${index + 1}`}</T></span>
        {file.size ? <span>{formatFileSize(file.size)}</span> : null}
      </div>
      <div className="flex gap-2">
        <a
          href={dataUrl}
          target="_blank"
          rel="noreferrer"
          className="btn btn-sm btn-line flex-1"
        >
          <T>View</T>
        </a>
        <a
          href={dataUrl}
          download={file.name || `attachment-${index + 1}`}
          className="btn btn-sm btn-line"
        >
          <T>Save</T>
        </a>
      </div>
    </div>
  )
}
