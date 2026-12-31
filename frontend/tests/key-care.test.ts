import test from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { CodeForm } from "@/components/account/code-form"
import { decryptTextWithKey, deriveEncryptionKey, encryptTextWithKey } from "@/lib/encryption"
import { shortKeys } from "@/lib/key-check"
import { resealTwoFactorSecrets } from "@/lib/two-factor-reseal"
import { openTwoFactorSecret, sealTwoFactorSecret } from "@/lib/two-factor-secret"

const root = path.join(__dirname, "..")

test("keys that are too short are named, without their value", () => {
  assert.deepEqual(shortKeys({ DATA_ENCRYPTION_KEY: "kurz", TWO_FACTOR_ENCRYPTION_KEY: "x".repeat(32) }), ["DATA_ENCRYPTION_KEY"])
  assert.deepEqual(shortKeys({}), [])
})

test("all 2FA secrets move to the present form and key, whoever signs in or not", async () => {
  const before = { data: process.env.DATA_ENCRYPTION_KEY, own: process.env.TWO_FACTOR_ENCRYPTION_KEY }
  process.env.DATA_ENCRYPTION_KEY = "old-key-with-more-than-32-characters"
  delete process.env.TWO_FACTOR_ENCRYPTION_KEY
  try {
    const v1 = encryptTextWithKey("V1SECRET", deriveEncryptionKey(process.env.DATA_ENCRYPTION_KEY))!
    assert.equal(decryptTextWithKey(v1, deriveEncryptionKey(process.env.DATA_ENCRYPTION_KEY)), "V1SECRET")
    const rows = [
      { discordId: "1", twoFactorSecret: "PLAINTEXT" },
      { discordId: "2", twoFactorSecret: `enc:v1:${v1.iv}:${v1.tag}:${v1.payload}` },
      { discordId: "3", twoFactorSecret: sealTwoFactorSecret("OTHERKEY") },
      { discordId: "4", twoFactorSecret: "enc:v2:AAAA:BBBB:CCCC" },
      { discordId: "5", twoFactorSecret: "CHANGED" },
    ]
    process.env.TWO_FACTOR_ENCRYPTION_KEY = "new-key-with-more-than-32-characters"
    const present = sealTwoFactorSecret("PRESENT")
    // More than one page.
    for (let index = 0; index < 250; index += 1) rows.push({ discordId: `6${String(index).padStart(4, "0")}`, twoFactorSecret: index === 249 ? "LAST" : present })
    const db = {
      userSecurity: {
        findMany: async ({ where, take }: any) => rows.filter((row) => row.discordId > where.discordId.gt).slice(0, take).map((row) => ({ ...row })),
        updateMany: async ({ where, data }: any) => {
          if (where.discordId === "5") rows[4].twoFactorSecret = "NEW FROM THE OWNER"
          const hit = rows.find((row) => row.discordId === where.discordId && row.twoFactorSecret === where.twoFactorSecret)
          if (hit) hit.twoFactorSecret = data.twoFactorSecret
          return { count: hit ? 1 : 0 }
        },
      },
    }
    assert.deepEqual(await resealTwoFactorSecrets(db), { renewed: 4, unreadable: 1 })
    delete process.env.DATA_ENCRYPTION_KEY
    for (const [index, secret] of [[0, "PLAINTEXT"], [1, "V1SECRET"], [2, "OTHERKEY"], [254, "LAST"]] as const) {
      assert.deepEqual(openTwoFactorSecret(rows[index].twoFactorSecret), { secret, needsReseal: false })
    }
    assert.equal(rows[4].twoFactorSecret, "NEW FROM THE OWNER")
    assert.deepEqual(await resealTwoFactorSecrets(db).then(({ unreadable }) => unreadable), 1)
  } finally {
    process.env.DATA_ENCRYPTION_KEY = before.data
    if (before.own === undefined) delete process.env.TWO_FACTOR_ENCRYPTION_KEY
    else process.env.TWO_FACTOR_ENCRYPTION_KEY = before.own
  }
})

test("codes are asked for in the page, never with a window of the browser", () => {
  const html = renderToStaticMarkup(createElement(CodeForm, { button: "Create new codes", hint: "The old ones stop working.", busy: false, onCode: () => undefined, onCancel: () => undefined }))
  assert.match(html, /autoComplete="one-time-code"|autocomplete="one-time-code"/)
  assert.match(html, /inputMode="numeric"|inputmode="numeric"/)
  const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? walk(path.join(dir, entry.name)) : [path.join(dir, entry.name)]))
  for (const file of ["app", "components", "lib"].flatMap((dir) => walk(path.join(root, dir))).filter((name) => /\.tsx?$/.test(name))) {
    assert.doesNotMatch(fs.readFileSync(file, "utf8"), /window\.(prompt|confirm|alert)\(/, path.relative(root, file))
  }
})
