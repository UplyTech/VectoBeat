import { expect, test } from "../helpers"

test("typing on the functions page leads to the function", async ({ page }) => {
  await page.goto("/features")
  const box = page.getByRole("searchbox")
  await box.fill("karaoke")
  await expect(page.getByRole("search").getByRole("link", { name: /karaoke/i })).toBeVisible()
  await box.fill("qwertz")
  await expect(page.getByRole("search").getByRole("link")).toHaveAttribute("href", "/ideas")
})

test("the links at the end of a page fold on a phone and stand open on a computer", async ({ page }, info) => {
  await page.goto("/pricing")
  const forum = page.locator("footer").getByRole("link", { name: "Forum", exact: true })
  if (info.project.name !== "phone") return expect(forum).toBeVisible()
  await expect(forum).toBeHidden()
  await page.locator("footer").getByRole("button", { name: "Community" }).click()
  await expect(forum).toBeVisible()
})

test("a link to a word in the glossary opens it", async ({ page }) => {
  await page.goto("/glossary#bpm")
  await expect(page.locator("#bpm").getByRole("link").first()).toBeVisible()
})
