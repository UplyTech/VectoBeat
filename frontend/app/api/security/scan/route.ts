import crypto from "crypto"
import { NextRequest, NextResponse } from "next/server"
import { fileTypeFromBuffer } from "file-type"
import { requireUser } from "@/lib/route-guards"
import {
  BLOCKED_MIME,
  BLOCKED_EXTENSIONS,
  TEXTUAL_MIME_PREFIXES,
  TEXTUAL_EXTENSIONS,
  looksLikeTextBuffer,
  extractTextPreview,
  SUSPICIOUS_PATTERNS,
} from "./_parts/patterns"

const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024

// Support Desk attachment scan: signed-in users only (15 MB per call).
export async function POST(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  const form = await request.formData()
  const file = form.get("file")
  const fileName = form.get("name")?.toString() ?? "upload.bin"

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "File payload missing." }, { status: 400 })
  }

  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)
  if (!buffer.length) {
    return NextResponse.json({ error: "File is empty." }, { status: 400 })
  }

  if (buffer.length > MAX_ATTACHMENT_BYTES) {
    return NextResponse.json({ error: "File exceeds 15MB limit." }, { status: 413 })
  }

  const detected = await fileTypeFromBuffer(buffer)
  const resolvedMime = detected?.mime || file.type || "application/octet-stream"
  const resolvedExt = detected?.ext || fileName.split(".").pop()?.toLowerCase() || "bin"
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex")

  const warnings: string[] = []
  let severity: "clean" | "warning" | "blocked" = "clean"
  let reason: string | undefined

  if (BLOCKED_MIME.has(resolvedMime) || BLOCKED_EXTENSIONS.has(resolvedExt)) {
    severity = "blocked"
    reason = `Attachments of type ${resolvedExt.toUpperCase()} are not allowed.`
  }

  const mismatchedType = file.type && detected?.mime && file.type !== detected.mime
  if (mismatchedType) {
    warnings.push(`MIME mismatch: reported ${file.type} but detected ${detected?.mime}.`)
    if (severity === "clean") severity = "warning"
  }

  if (buffer.slice(0, 2).toString("utf-8") === "MZ") {
    severity = "blocked"
    reason = "Executable binaries are blocked."
  }

  if (buffer.includes(Buffer.from("vbaProject.bin"))) {
    severity = "blocked"
    reason = "Office macro payloads are not allowed."
  }

  const maybeText =
    TEXTUAL_MIME_PREFIXES.some((prefix) => resolvedMime.startsWith(prefix)) ||
    TEXTUAL_EXTENSIONS.has(resolvedExt) ||
    looksLikeTextBuffer(buffer)

  let textPreview: string | null = null
  if (maybeText) {
    textPreview = extractTextPreview(buffer)
    const lowered = textPreview.toLowerCase()
    for (const pattern of SUSPICIOUS_PATTERNS) {
      const matched =
        pattern instanceof RegExp
          ? pattern.test(textPreview)
          : pattern(textPreview)

      if (matched) {
        warnings.push(
          `Suspicious signature detected: ${pattern instanceof RegExp ? pattern.source : "curl pipe execution"
          }`
        )
        if (severity === "clean") severity = "warning"
      }
    }
    if (lowered.includes("-----begin rsa private key-----")) {
      severity = "blocked"
      reason = "Private key material cannot be uploaded."
    }
  }

  if (resolvedMime === "application/zip" && buffer.includes(Buffer.from("PK", "utf-8"))) {
    warnings.push("Compressed archives receive extra screening—only attach if necessary.")
    if (severity === "clean") severity = "warning"
  }

  const payload = {
    allowed: severity !== "blocked",
    severity,
    reason,
    mime: resolvedMime,
    extension: resolvedExt,
    sha256,
    warnings,
    textPreview,
  }

  if (!payload.allowed) {
    return NextResponse.json(payload, { status: 400 })
  }

  return NextResponse.json(payload)
}
