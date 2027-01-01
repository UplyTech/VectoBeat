import { createHmac } from "node:crypto"
import { GUARDED } from "../people"
import { expect, signIn, test } from "../helpers"

/** The code an app on a phone would show now (RFC 6238). */
const codeNow = (secret: string) => {
  const bits = [...secret].map((letter) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(letter).toString(2).padStart(5, "0")).join("")
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((byte) => parseInt(byte, 2)))
  const step = Buffer.alloc(8)
  step.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)))
  const hash = createHmac("sha1", key).update(step).digest()
  return String((hash.readUInt32BE(hash[19] & 15) & 0x7fffffff) % 1_000_000).padStart(6, "0")
}

test("new spare codes: the page asks for a code itself, a wrong one gives nothing, the right one ten", async ({ page, context, baseURL }) => {
  page.on("dialog", () => expect("a window of the browser").toBe("never opened"))
  await signIn(context, baseURL!, GUARDED.session, GUARDED.id)
  await page.goto("/account?tab=security")
  const security = page.getByRole("button", { name: "Security", exact: true }).first()
  if (await security.isVisible()) await security.click()
  await page.getByRole("button", { name: "Create new ones" }).click()

  const field = page.getByLabel("Current code from your app")
  await expect(field).toBeFocused()
  const right = codeNow(GUARDED.secret)
  await field.fill(right === "000000" ? "111111" : "000000")
  await page.getByRole("button", { name: "Create new codes" }).click()
  await expect(page.locator("main [role=alert]")).toBeVisible()
  await expect(page.getByText("These codes are shown only now.")).toHaveCount(0)

  if (!(await field.isVisible())) await page.getByRole("button", { name: "Create new ones" }).click()
  await field.fill(codeNow(GUARDED.secret))
  await page.getByRole("button", { name: "Create new codes" }).click()
  await expect(page.getByText("These codes are shown only now.")).toBeVisible()
  await expect(page.locator("main [role=status] li")).toHaveCount(10)
})
