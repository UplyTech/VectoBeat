#!/usr/bin/env node

/**
 * Scheduled/on-demand compliance export job.
 *
 * Fetches queue/moderation/billing exports from the control panel API,
 * encrypts them with AES-256-GCM, writes them to disk, and optionally
 * uploads to S3 or SFTP with at-rest encryption.
 */

import fs from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { uploadToS3, uploadToSftp } from "./compliance/delivery.mjs"
import { encryptBuffer, readKey } from "./compliance/encryption.mjs"

const __dirname = path.dirname(fileURLToPath(import.meta.url))

const REQUIRED_ENV = [
  "COMPLIANCE_EXPORT_BASE_URL",
  "COMPLIANCE_EXPORT_BEARER",
  "COMPLIANCE_EXPORT_GUILD_ID",
  "COMPLIANCE_EXPORT_DISCORD_ID",
  "COMPLIANCE_ENCRYPTION_KEY",
]

const missing = REQUIRED_ENV.filter((key) => !process.env[key])
if (missing.length) {
  console.error(`[compliance-export] Missing required env vars: ${missing.join(", ")}`)
  process.exit(1)
}

const DELIVERY_MODE = (process.env.COMPLIANCE_DELIVERY_MODE || "local").toLowerCase()
const EXPORT_TYPES =
  process.env.COMPLIANCE_EXPORT_TYPES?.split(",").map((value) => value.trim()).filter(Boolean) ??
  ["queue", "moderation", "billing"]
const EXPORT_FORMAT = process.env.COMPLIANCE_EXPORT_FORMAT?.toLowerCase() === "csv" ? "csv" : "jsonl"
const BASE_URL = process.env.COMPLIANCE_EXPORT_BASE_URL.replace(/\/$/, "")
const AUTH_TOKEN = process.env.COMPLIANCE_EXPORT_BEARER
const GUILD_ID = process.env.COMPLIANCE_EXPORT_GUILD_ID
const DISCORD_ID = process.env.COMPLIANCE_EXPORT_DISCORD_ID
const OUTPUT_ROOT = process.env.COMPLIANCE_EXPORT_OUTPUT || path.join(__dirname, "..", "compliance-exports")

const KEY = readKey(process.env.COMPLIANCE_ENCRYPTION_KEY)

const fetchExport = async (type) => {
  const params = new URLSearchParams({
    guildId: GUILD_ID,
    discordId: DISCORD_ID,
    type,
    format: EXPORT_FORMAT,
  })
  const response = await fetch(`${BASE_URL}/api/control-panel/compliance/export?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${AUTH_TOKEN}`,
    },
  })
  if (!response.ok) {
    const body = await response.text()
    throw new Error(`Export fetch failed (${type}): ${response.status} ${body}`)
  }
  return Buffer.from(await response.text(), "utf-8")
}

const run = async () => {
  const createdAt = new Date().toISOString()
  const guildDir = path.join(OUTPUT_ROOT, GUILD_ID)
  await fs.mkdir(guildDir, { recursive: true })
  for (const type of EXPORT_TYPES) {
    try {
      console.log(`[compliance-export] Fetching ${type} export…`)
      const raw = await fetchExport(type)
      const encrypted = encryptBuffer(raw, KEY)
      const fileName = `${createdAt.replace(/[:.]/g, "-")}-${type}.${EXPORT_FORMAT}.enc.json`
      const payload = {
        version: 1,
        guildId: GUILD_ID,
        type,
        format: EXPORT_FORMAT,
        createdAt,
        iv: encrypted.iv,
        authTag: encrypted.authTag,
        ciphertext: encrypted.ciphertext,
      }
      const filePath = path.join(guildDir, fileName)
      await fs.writeFile(filePath, JSON.stringify(payload, null, 2))
      console.log(`[compliance-export] Wrote encrypted export to ${filePath}`)

      if (DELIVERY_MODE === "s3") {
        await uploadToS3(filePath, `${GUILD_ID}/${fileName}`)
        console.log(`[compliance-export] Uploaded to S3 (${fileName}).`)
      } else if (DELIVERY_MODE === "sftp") {
        await uploadToSftp(filePath, fileName)
        console.log(`[compliance-export] Uploaded via SFTP (${fileName}).`)
      } else {
        console.log("[compliance-export] Delivery mode set to local; skipping upload.")
      }
    } catch (error) {
      console.error(`[compliance-export] Failed to process export ${type}:`, error)
      if (process.env.COMPLIANCE_EXIT_ON_FAILURE === "true") {
        process.exitCode = 1
      }
    }
  }
}

run()
