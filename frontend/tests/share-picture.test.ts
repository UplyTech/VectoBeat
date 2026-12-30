import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import test from "node:test"
import { SHARE_OBJECTS, readSharePicture, shareObject, sharePictureUrl } from "../lib/share-picture"
import { buildPageMetadata } from "../lib/seo"

process.env.SHARE_PICTURE_SECRET = "test"
const query = (url: string) => new URL(url, "https://example.org").searchParams

test("a page gets a picture with its own title and object", () => {
  const read = readSharePicture(query(sharePictureUrl("/pricing", "Preise | VectoBeat")))
  assert.deepEqual([read?.title, read?.object], ["Preise", "badge"])
  assert.equal(shareObject("/"), "skull")
  assert.equal(shareObject("/use-cases/gaming"), "gamepad")
})

test("words of somebody else are refused", () => {
  const url = sharePictureUrl("/pricing", "Preise")
  assert.equal(readSharePicture(query(url.replace("Preise", "Gratis"))), null)
  assert.equal(readSharePicture(new URLSearchParams("t=x&o=skull&g=violet")), null)
})

test("every object has its picture, and a long title stays readable", () => {
  assert.deepEqual(SHARE_OBJECTS.filter((name) => !fs.existsSync(path.join(process.cwd(), "public", "og", `${name}.png`))), [])
  assert.ok(readSharePicture(query(sharePictureUrl("/blog/x", "Lang ".repeat(60))))!.title.length <= 110)
})

test("the metadata of a page names the picture", () => {
  const { openGraph } = buildPageMetadata({ title: "Ideen | VectoBeat", description: "", path: "/ideas" })
  assert.match(JSON.stringify(openGraph?.images), /share-picture\?t=Ideen&o=bubble/)
})
