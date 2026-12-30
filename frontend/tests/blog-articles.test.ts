/** The articles in content/blog: what a folder has to contain, and that the real ones do. */
import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { articleOf, minutesOf, readArticles } from "../lib/blog/articles"

const INDEX = { order: 1, category: "music", author: "skull", long: false, picture: "radio", music: "lofi", needs: null }
const TEXT = "# Titel\nKurz gesagt.\n\n## Los\n\n![Player](shot:player)\n"
const folder = (articles: Record<string, { index?: object; de?: string; en?: string }>) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "vb-blog-"))
  for (const [slug, { index, de = TEXT, en = TEXT }] of Object.entries(articles)) {
    fs.mkdirSync(path.join(root, slug))
    fs.writeFileSync(path.join(root, slug, "index.json"), JSON.stringify({ ...INDEX, ...index }))
    fs.writeFileSync(path.join(root, slug, "de.md"), de)
    fs.writeFileSync(path.join(root, slug, "en.md"), en)
  }
  return root
}

test("the articles of the website are complete and right", () => {
  const { articles, problems } = readArticles()
  assert.deepEqual(problems, [])
  for (const { slug } of articles) for (const language of ["de", "en"] as const) assert.ok(articleOf(slug, language)?.minutes)
})

test("title, short text and text come from the lines of the file, in the planned order", () => {
  const { articles, problems } = readArticles(folder({ second: { index: { order: 2 } }, first: {} }))
  assert.deepEqual(problems, [])
  assert.deepEqual(articles.map((article) => article.slug), ["first", "second"])
  assert.deepEqual(articles[0].texts.de, { title: "Titel", excerpt: "Kurz gesagt.", content: "## Los\n\n![Player](shot:player)" })
})

test("a broken article is named and left out, the others stay", () => {
  const { articles, problems } = readArticles(folder({
    good: {},
    twin: {},
    "Bad-Name": { index: { order: 3 } },
    "no-title": { index: { order: 4 }, de: "Titel\nKurz.\n\nText" },
    "no-gap": { index: { order: 5 }, en: "# Title\nShort.\nText" },
    "long-excerpt": { index: { order: 6 }, de: `# Titel\n${"a".repeat(161)}\n\nText` },
    "wrong-picture": { index: { order: 7, picture: "castle" } },
    "wrong-shot": { index: { order: 8 }, en: "# Title\nShort.\n\n![x](shot:castle)" },
  }))
  assert.deepEqual(articles.map((article) => article.slug), ["good", "twin"])
  for (const part of ["twin: good already has place 1", "Bad-Name:", "no-title: de.md:", "no-gap: en.md:", "long-excerpt: de.md:", "wrong-picture: index.json: picture", "wrong-shot: en.md: there is no picture shot:castle"]) {
    assert.ok(problems.some((problem) => problem.startsWith(part)), `${part} in ${problems.join("\n")}`)
  }
})

test("reading time counts words, not code", () => {
  assert.equal(minutesOf("Wort ".repeat(600)), 3)
  assert.equal(minutesOf(`kurz\n\`\`\`\n${"code ".repeat(2000)}\n\`\`\``), 1)
})
