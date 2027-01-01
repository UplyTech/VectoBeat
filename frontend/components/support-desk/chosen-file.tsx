"use client"

/** One file before it is sent. */
import { T } from "@/components/site/t"
import type { AttachmentPreview } from "./types"
import { formatFileSize } from "./words"

export const ChosenFile = ({ preview, showContent, image, video, audio, pdf, text, statusTone, statusLabel, handleRemoveAttachment }: {
  preview: AttachmentPreview
  showContent: boolean
  image: boolean
  video: boolean
  audio: boolean
  pdf: boolean
  text: boolean
  statusTone: "bg-green-500/10 text-green-400" | "bg-red-500/10 text-destructive" | "bg-amber-500/10 text-amber-400"
  statusLabel: string
  handleRemoveAttachment: (id: string) => void
}) => (
  <div
    className="space-y-3 rounded-lg border border-border/40 bg-card p-3 text-sm text-foreground/70"
  >
    <div className="relative rounded-lg border border-border/30 bg-card p-2">
      {showContent ? (
        image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview.url} alt={preview.name} className="h-40 w-full rounded-md object-cover" />
        ) : video ? (
          <video controls src={preview.url} className="h-40 w-full rounded-md bg-black/30" />
        ) : audio ? (
          <audio controls className="w-full">
            <source src={preview.url} type={preview.type} />
          </audio>
        ) : pdf ? (
          <iframe src={preview.url} title={preview.name} className="h-40 w-full rounded-md bg-white" />
        ) : text ? (
          <pre tabIndex={0} className="h-40 overflow-auto rounded-md bg-card/80 p-2 font-mono text-sm leading-relaxed text-foreground">
            {preview.textContent || "Attachment content unavailable."}
          </pre>
        ) : (
          <p className="text-center text-sm text-foreground/60">
            <T>Preview unavailable. The file will still be delivered to support.</T>
          </p>
        )
      ) : preview.status === "blocked" ? (
        <p className="text-center text-sm text-destructive">
          <T>{preview.error || "Blocked by security policy."}</T>
        </p>
      ) : (
        <p className="text-center text-sm text-foreground/60"><T>Scanning attachment…</T></p>
      )}
      {preview.status === "scanning" && (
        <div className="absolute inset-0 rounded-lg bg-background/70 backdrop-blur-sm flex items-center justify-center text-sm font-semibold text-foreground">
          <T>Running security scan…</T>
        </div>
      )}
    </div>
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="space-y-1">
        <p className="text-sm font-semibold text-foreground">{preview.name}</p>
        <p>{formatFileSize(preview.size)}</p>
        <span className={`inline-flex w-fit rounded-full px-2 py-0.5 text-sm font-semibold ${statusTone}`}>
          <T>{statusLabel}</T>
        </span>
        {preview.warnings && preview.warnings.length > 0 && (
          <ul className="list-disc space-y-1 pl-5 text-sm text-amber-400">
            {preview.warnings.map((warning, index) => (
              <li key={`${preview.id}-warning-${index}`}>{warning}</li>
            ))}
          </ul>
        )}
      </div>
      <button
        type="button"
        onClick={() => handleRemoveAttachment(preview.id)}
        className="border border-destructive/40 text-destructive hover:bg-destructive/10 px-4 py-2 text-sm rounded-lg font-semibold transition-colors"
      >
        <T>Remove</T>
      </button>
    </div>
  </div>
)
