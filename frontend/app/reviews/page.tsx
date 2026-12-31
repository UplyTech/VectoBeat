export const dynamic = "force-dynamic"

import { Words } from "@/components/site/words"
import Link from "next/link"
import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ReviewForm } from "@/components/forms/review-form"
import { PageHeader } from "@/components/site/page-header"
import { Stars } from "@/components/site/stars"
import { orEmpty } from "@/lib/community/core"
import { getViewer } from "@/lib/community/viewer"
import { listPublishedReviews, ownReview, reviewPlaces } from "@/lib/reviews"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Reviews | VectoBeat, the Discord music bot", de: "Bewertungen | VectoBeat, der Musikbot für Discord" }),
    description: text({ en: "What people write about VectoBeat. Real reviews only, from signed-in users.", de: "Was Leute über VectoBeat schreiben. Nur echte Bewertungen von angemeldeten Nutzern." }),
    path: "/reviews",
    language: text.language,
  })
}

export default async function ReviewsPage() {
  const [text, reviews, viewer] = await Promise.all([getText(), listPublishedReviews(), getViewer()])
  const own = viewer ? await orEmpty((async () => ownReview(viewer.id))(), null) : null
  const places = reviewPlaces()
  return (
    <div>
      <Navigation />
      <main>
        <PageHeader
          scene="stars" form="split"
          title={text({ en: "Say it as it is.", de: "Sag, wie es ist." })}
          intro={text({ en: "Reviews from people who use VectoBeat. We read each one before it appears, but we do not change or remove criticism.", de: "Bewertungen von Leuten, die VectoBeat nutzen. Wir lesen jede, bevor sie erscheint, ändern oder löschen Kritik aber nicht." })}
        />
        <div className="wrap grid items-start gap-x-14 gap-y-12 pb-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section>
            <h2 className="mb-6 text-3xl font-extrabold">{reviews.length > 0 ? text({ en: "Received so far", de: "Bisher bekommen" }) : text({ en: "Be the first", de: "Mach den Anfang" })}</h2>
            {reviews.length === 0 && (
              <p className="max-w-[48ch] text-lg text-foreground/70">{text({ en: "There is no review here yet. We could have made some up. We would rather wait for yours.", de: "Hier steht noch keine Bewertung. Wir hätten welche erfinden können. Lieber warten wir auf deine." })}</p>
            )}
            <ul className="space-y-5 empty:hidden">
              {reviews.map((review) => (
                <li key={review.id} className="bg-[#251049] p-6 sm:p-7">
                  <Stars value={review.rating} label={text({ en: `${review.rating} of 5 stars`, de: `${review.rating} von 5 Sternen` })} />
                  <blockquote className="mt-2.5 whitespace-pre-line break-words text-xl leading-relaxed">{review.message}</blockquote>
                  <p className="mt-3 text-foreground/65">
                    {review.name}
                    {review.server && `, ${review.server}`}
                    {review.usesBot && <span className="block">{text({ en: "VectoBeat was on one of their servers when this was written.", de: "Beim Schreiben war VectoBeat auf einem ihrer Server." })}</span>}
                  </p>
                </li>
              ))}
            </ul>
            <div className="mt-10 max-w-[60ch] text-foreground/75">
              <h2 className="text-xl font-extrabold text-foreground"><Words>{text({ en: "Are they real?", de: "Sind die echt?" })}</Words></h2>
              <p className="mt-2">{text({ en: "Only people who are signed in with Discord can write one, and each of them only one. When it is sent we check whether VectoBeat is on one of their servers and say so below the review. Nobody gets anything for a review, no points either.", de: "Schreiben kann nur, wer mit Discord angemeldet ist, und jeder nur eine. Beim Absenden prüfen wir, ob VectoBeat auf einem der Server dieser Person ist, und schreiben es darunter. Für eine Bewertung gibt es nichts, auch keine Punkte." })}</p>
            </div>
            {places.length > 0 && (
              <p className="mt-6 flex flex-wrap items-center gap-3 text-foreground/75">
                {text({ en: "You can also write here:", de: "Du kannst auch hier schreiben:" })}
                {places.map((place) => <a key={place.name} href={place.url} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-line">{place.name}</a>)}
              </p>
            )}
          </section>
          {viewer ? <ReviewForm key={own?.status} name={viewer.name} own={own} /> : (
            <div className="rounded-2xl bg-[#2b1459] p-7 shadow-[0_22px_50px_rgba(8,2,20,.42)] sm:p-10">
              <h2 className="text-3xl font-extrabold"><Words>{text({ en: "How does it run for you?", de: "Wie läuft es bei dir?" })}</Words></h2>
              <p className="mt-3 text-xl">{text({ en: "Sign in, so that we know there is a person behind it.", de: "Melde dich an, damit wir wissen, dass ein Mensch dahintersteht." })}</p>
              <Link href="/login?next=/reviews" className="btn btn-flow mt-6">{text({ en: "Sign in with Discord", de: "Mit Discord anmelden" })}</Link>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
