/** What makes a file suspicious. */
import { TextDecoder } from "util"

 // 15MB cap
export const BLOCKED_MIME = new Set([
  "application/x-msdownload",
  "application/x-msdos-program",
  "application/x-msi",
  "application/java-archive",
  "application/x-bat",
  "application/x-sh",
  "application/x-elf",
  "application/vnd.ms-cab-compressed",
])

export const BLOCKED_EXTENSIONS = new Set(["exe", "bat", "cmd", "com", "jar", "msi", "scr", "ps1", "vbs", "apk"])

const containsCurlPipe = (input: string): boolean => {
  const lower = input.toLowerCase()

  const curlIndex = lower.indexOf("curl ")
  if (curlIndex === -1) return false

  const pipeIndex = lower.indexOf("|", curlIndex)
  return pipeIndex !== -1
}

export const SUSPICIOUS_PATTERNS: Array<
  RegExp | ((input: string) => boolean)
> = [
    /powershell/i,
    /Invoke-WebRequest/i,
    /cmd\.exe/i,
    /<script/i,
    /document\.write/i,
    /eval\(/i,
    /WScript\.Shell/i,
    /AutoOpen/i,
    /vbaProject/i,
    /base64,/i,
    /chmod\s+\+x/i,
    containsCurlPipe,
  ]

export const TEXTUAL_MIME_PREFIXES = ["text/", "application/json", "application/xml", "application/javascript", "application/x-sh"]
export const TEXTUAL_EXTENSIONS = new Set(["txt", "json", "xml", "csv", "md", "yaml", "yml", "js", "ts", "sh", "py", "rb", "lua"])

export const looksLikeTextBuffer = (buffer: Buffer) => {
  const sample = buffer.subarray(0, Math.min(buffer.length, 1024))
  let suspicious = 0
  for (const byte of sample) {
    if (byte === 9 || byte === 10 || byte === 13) continue
    if (byte >= 32 && byte <= 126) continue
    suspicious++
  }
  return suspicious / sample.length < 0.1
}

export const extractTextPreview = (buffer: Buffer) => {
  const slice = buffer.subarray(0, Math.min(buffer.length, 4000))
  const decoder = new TextDecoder("utf-8", { fatal: false })
  return decoder.decode(slice)
}
