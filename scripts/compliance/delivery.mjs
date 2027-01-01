/** Brings an encrypted export to S3 or SFTP, with the programs `aws` and `sftp`. */
import { execFile } from "node:child_process"
import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"

const execCommand = async (command, args, env = process.env) =>
  new Promise((resolve, reject) => {
    const child = execFile(command, args, { env, stdio: "inherit" }, (error) => {
      if (error) {
        reject(error)
      } else {
        resolve()
      }
    })
    child.on("error", reject)
  })

export const uploadToS3 = async (filePath, keyName) => {
  const bucket = process.env.COMPLIANCE_S3_BUCKET
  const region = process.env.COMPLIANCE_S3_REGION || process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION
  if (!bucket || !region) {
    throw new Error("COMPLIANCE_S3_BUCKET and COMPLIANCE_S3_REGION are required for S3 delivery.")
  }
  const prefix = process.env.COMPLIANCE_S3_PREFIX || ""
  const target = `s3://${bucket}/${[prefix, keyName].filter(Boolean).join("/")}`
  await execCommand(
    "aws",
    ["s3", "cp", filePath, target, "--sse", "AES256"],
    { ...process.env, AWS_DEFAULT_REGION: region, AWS_REGION: region },
  )
}

export const uploadToSftp = async (filePath, remoteKey) => {
  const host = process.env.COMPLIANCE_SFTP_HOST
  const user = process.env.COMPLIANCE_SFTP_USER
  const port = process.env.COMPLIANCE_SFTP_PORT || "22"
  const identityFile = process.env.COMPLIANCE_SFTP_IDENTITY_FILE
  const remoteDir = process.env.COMPLIANCE_SFTP_PATH || "/uploads"
  if (!host || !user || !identityFile) {
    throw new Error(
      "COMPLIANCE_SFTP_HOST, COMPLIANCE_SFTP_USER, and COMPLIANCE_SFTP_IDENTITY_FILE are required for SFTP delivery.",
    )
  }
  const batchFile = path.join(await fs.mkdtemp(path.join(os.tmpdir(), "sftp-")), "batch.txt")
  const remotePath = `${remoteDir.replace(/\/$/, "")}/${remoteKey}`
  await fs.writeFile(batchFile, `put "${filePath}" "${remotePath}"\n`)
  try {
    await execCommand("sftp", ["-i", identityFile, "-o", "StrictHostKeyChecking=yes", "-P", port, "-b", batchFile, `${user}@${host}`])
  } finally {
    await fs.rm(path.dirname(batchFile), { recursive: true, force: true }).catch(() => {})
  }
}
