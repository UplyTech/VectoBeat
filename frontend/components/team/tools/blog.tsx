"use client"

import { useState, type ChangeEvent, type FormEvent } from "react"
import Link from "next/link"
import type { TeamPlan } from "@/lib/blog/plan"
import type { BlogPost } from "@/lib/db"
import { useLocale, useText } from "@/lib/ui-language"
import { AreaHeader, Heading, Labelled, Line, State, SureButton, useTeamAction, useTeamData } from "../parts"
import { BlogPlan, PlanArticle, Reads } from "./blog-plan"

const words = (content: string) => content.replace(/```[^`]{0,5000}```/g, " ").split(/\s+/).filter((word) => /\p{L}/u.test(word)).length
const slugOf = (title: string) => title.toLowerCase().replaceAll("ä", "ae").replaceAll("ö", "oe").replaceAll("ü", "ue").replaceAll("ß", "ss").normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80)

export function BlogTool({ me }: { me: string }) {
  const text = useText()
  const locale = useLocale()
  const { data, setData, failed, reload } = useTeamData<{ plan: TeamPlan; posts: BlogPost[] }>("/api/team/blog")
  const { run, busy } = useTeamAction()
  const [editing, setEditing] = useState<BlogPost | "new" | null>(null)
  const [reading, setReading] = useState<string | null>(null)
  const save = async (fields: Record<string, unknown>) => {
    const post = editing === "new" ? null : editing
    const done = await run(post ? `/api/blog/${encodeURIComponent(post.id)}` : "/api/blog", post ? "PATCH" : "POST", fields, post ? text({ en: "Saved", de: "Gespeichert" }) : text({ en: "Published", de: "Veröffentlicht" }))
    if (!done) return
    setEditing(null)
    await reload()
  }
  const remove = async (id: string) => {
    if (await run(`/api/blog/${encodeURIComponent(id)}`, "DELETE", {}, text({ en: "Deleted", de: "Gelöscht" }))) await reload()
  }
  if (editing) return <Editor key={editing === "new" ? "new" : editing.id} post={editing === "new" ? null : editing} me={me} busy={busy} onSave={save} onClose={() => setEditing(null)} />
  if (reading) return <PlanArticle slug={reading} edited={data?.plan.articles.find((article) => article.slug === reading)?.edited ?? []} onClose={() => setReading(null)} reload={reload} />
  return (
    <>
      <AreaHeader area="blog" />
      <State data={data} failed={failed} onRetry={reload}>
        {data && <BlogPlan plan={data.plan} onChange={(plan) => setData({ ...data, plan })} reload={reload} onOpen={(slug) => { setReading(slug); window.scrollTo({ top: 0 }) }} />}
        <Heading>{text({ en: "Articles of your own", de: "Eigene Artikel" })}</Heading>
        <p className="mb-4 max-w-[64ch] text-foreground/65">{text({ en: "They come out when you say so, next to the plan.", de: "Sie erscheinen, wann du es sagst, neben dem Plan." })}</p>
        <button type="button" onClick={() => setEditing("new")} className="btn btn-line mb-4">{text({ en: "Write an article", de: "Artikel schreiben" })}</button>
        <ul>
          {data?.posts.map((post) => (
            <Line
              key={post.id}
              title={<Link href={`/blog/${encodeURIComponent(post.slug || post.id)}`} className="hover:text-primary">{post.title}</Link>}
              side={
                <>
                  <button type="button" onClick={() => setEditing(post)} className="btn btn-sm btn-line">{text({ en: "Change", de: "Ändern" })}</button>
                  <SureButton disabled={busy} question={text({ en: "Delete this article?", de: "Diesen Artikel löschen?" })} yes={text({ en: "Delete", de: "Löschen" })} onYes={() => remove(post.id)}>{text({ en: "Delete", de: "Löschen" })}</SureButton>
                </>
              }
            >
              {new Date(post.publishedAt) > new Date() ? <>{text({ en: "Comes out on", de: "Erscheint am" })} {new Date(post.publishedAt).toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" })}, {post.author}</> : <>{new Date(post.publishedAt).toLocaleDateString(locale, { dateStyle: "medium" })}, {post.author}, <Reads count={post.views} /></>}
            </Line>
          ))}
        </ul>
      </State>
    </>
  )
}

function Editor({ post, me, busy, onSave, onClose }: { post: BlogPost | null; me: string; busy: boolean; onSave: (_fields: Record<string, unknown>) => Promise<void>; onClose: () => void }) {
  const text = useText()
  const [title, setTitle] = useState(post?.title ?? "")
  const [slug, setSlug] = useState(post?.slug ?? "")
  const [image, setImage] = useState(post?.image ?? "")
  const [problem, setProblem] = useState<string | null>(null)
  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const form = new FormData()
    form.set("file", file)
    const response = await fetch("/api/upload", { method: "POST", body: form, credentials: "include" }).catch(() => null)
    const answer = await response?.json().catch(() => null)
    if (response?.ok && answer?.url) {
      setImage(answer.url)
      setProblem(null)
    } else setProblem(text({ en: "The picture did not work. It has to be PNG, JPG, WebP or GIF and at most 5 MB.", de: "Das Bild hat nicht geklappt. Es muss PNG, JPG, WebP oder GIF sein und höchstens 5 MB groß." }))
  }
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const content = String(form.get("content"))
    const when = String(form.get("publishedAt"))
    void onSave({
      title,
      slug: slug || slugOf(title),
      author: form.get("author"),
      category: form.get("category"),
      excerpt: form.get("excerpt"),
      content,
      image: image || null,
      readTime: `${Math.max(1, Math.round(words(content) / 200))} min read`,
      ...(when ? { publishedAt: new Date(when).toISOString() } : post ? { publishedAt: post.publishedAt } : {}),
    })
  }
  return (
    <form onSubmit={submit} className="grid max-w-3xl gap-5">
      <Heading>{post ? text({ en: "Change article", de: "Artikel ändern" }) : text({ en: "New article", de: "Neuer Artikel" })}</Heading>
      <Labelled label={text({ en: "Title", de: "Titel" })}><input required value={title} onChange={(event) => setTitle(event.target.value)} maxLength={180} className="field" /></Labelled>
      <Labelled label={text({ en: "Address", de: "Adresse" })} hint={`/blog/${slug || slugOf(title)}`}><input value={slug} onChange={(event) => setSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "-"))} placeholder={slugOf(title)} className="field" /></Labelled>
      <div className="grid gap-5 sm:grid-cols-2">
        <Labelled label={text({ en: "Written by", de: "Geschrieben von" })}><input name="author" required defaultValue={post?.author ?? me} className="field" /></Labelled>
        <Labelled label={text({ en: "Category", de: "Kategorie" })}><input name="category" defaultValue={post?.category ?? "Announcement"} className="field" /></Labelled>
      </div>
      <Labelled label={text({ en: "In one or two sentences", de: "In ein, zwei Sätzen" })} hint={text({ en: "Stands in the list and when somebody shares the article.", de: "Steht in der Liste und wenn jemand den Artikel teilt." })}><textarea name="excerpt" required rows={2} defaultValue={post?.excerpt} className="field" /></Labelled>
      <Labelled label={text({ en: "Text", de: "Text" })} hint={text({ en: "## makes a heading, **bold**, - a list, [word](https://…) a link.", de: "## macht eine Überschrift, **fett**, - eine Liste, [Wort](https://…) einen Link." })}><textarea name="content" required rows={16} defaultValue={post?.content} className="field font-mono" /></Labelled>
      <div className="grid gap-2">
        <Labelled label={text({ en: "Picture", de: "Bild" })}><input value={image} onChange={(event) => setImage(event.target.value)} placeholder="https://…" className="field" /></Labelled>
        <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label={text({ en: "Upload a picture", de: "Bild hochladen" })} onChange={(event) => void upload(event)} className="text-foreground/70 file:mr-3 file:rounded-md file:border file:border-foreground/20 file:bg-transparent file:px-3.5 file:py-1.5 file:text-foreground" />
        {/* eslint-disable-next-line @next/next/no-img-element -- any address */}
        {/^(?:https:\/\/|\/)/.test(image) && <img src={image} alt="" className="h-32 w-auto max-w-full rounded-lg object-cover" />}
        {problem && <p role="alert" className="text-amber-300">{problem}</p>}
      </div>
      <Labelled label={text({ en: "Publish later", de: "Später veröffentlichen" })} hint={text({ en: "Empty means right away. On our Discord server it appears at once, newsletter readers find it in the mail on Friday.", de: "Leer heißt sofort. Auf unserem Discord-Server steht er gleich, Newsletter-Leser finden ihn in der Mail am Freitag." })}><input name="publishedAt" type="datetime-local" className="field max-w-xs" /></Labelled>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className="btn btn-flow disabled:opacity-50">{post ? text({ en: "Save", de: "Speichern" }) : text({ en: "Publish", de: "Veröffentlichen" })}</button>
        <button type="button" onClick={onClose} className="btn btn-line">{text({ en: "Cancel", de: "Abbrechen" })}</button>
      </div>
    </form>
  )
}
