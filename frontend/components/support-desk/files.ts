/** Reads and checks files. */
import { apiClient } from "@/lib/api-client"
import type { ScanResult } from "./types"

export const getAuthToken = () => (typeof window === "undefined" ? "" : localStorage.getItem("discord_token") ?? "")

export const isImageType = (type?: string) => (type ? type.startsWith("image/") : false)
export const isVideoType = (type?: string) => (type ? type.startsWith("video/") : false)
export const isAudioType = (type?: string) => (type ? type.startsWith("audio/") : false)
export const isPdfType = (type?: string) => type === "application/pdf"

export const isTextType = (type?: string) =>
  type ? type.startsWith("text/") || ["application/json", "application/xml"].includes(type) : false

const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024

export const buildDataUrl = (type: string | undefined, content: string) =>
  `data:${type || "application/octet-stream"};base64,${content}`

export const decodeTextFromBase64 = (content?: string) => {
  if (!content || typeof window === "undefined") return ""
  try {
    const binary = window.atob(content)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    return new TextDecoder().decode(bytes)
  } catch {
    return ""
  }
}

export const performAttachmentScan = async (file: File): Promise<ScanResult> => {
  if (file.size > MAX_ATTACHMENT_BYTES) {
    return { allowed: false, severity: "blocked", reason: "File exceeds 15MB limit.", mime: file.type, extension: "", sha256: "" }
  }
  const data = new FormData()
  data.set("file", file)
  data.set("name", file.name)
  const payload: ScanResult = await apiClient<any>("/api/security/scan", {
    method: "POST",
    body: data,
  }).catch(() => ({
    allowed: false,
    severity: "blocked",
    reason: "Security scan failed.",
    mime: file.type || "application/octet-stream",
    extension: "",
    warnings: [],
    sha256: "",
  }))
  return payload
}
