export const dynamic = "force-dynamic"

import Footer from "@/components/footer"
import Navigation from "@/components/navigation"
import { ReviewForm } from "@/components/forms/review-form"
import { PageHeader } from "@/components/site/page-header"
import { Stars } from "@/components/site/stars"
import { listPublishedReviews } from "@/lib/reviews"
import { buildPageMetadata } from "@/lib/seo"
import { getText } from "@/lib/ui-language-server"

export async function generateMetadata() {
  const text = await getText()
  return buildPageMetadata({
    title: text({ en: "Reviews | VectoBeat, the Discord music bot", de: "Bewertungen | VectoBeat, der Musikbot für Discord" }),
    description: text({ en: "What server owners write about VectoBeat. Real reviews only, sent in through this page.", de: "Was Serverbetreiber über VectoBeat schreiben. Nur echte Bewertungen, eingeschickt über diese Seite." }),
    path: "/reviews",
    language: text.language,
  })
}

export default async function ReviewsPage() {
  const [text, reviews] = await Promise.all([getText(), listPublishedReviews()])
  return (
    <div>
      <Navigation />
      <main>
        <PageHeader
          object="bubble"
          title={text({ en: "Say it as it is.", de: "Sag, wie es ist." })}
          intro={text({ en: "Reviews from people who run VectoBeat on their server. We read each one before it appears, but we do not change or remove criticism.", de: "Bewertungen von Leuten, die VectoBeat auf ihrem Server haben. Wir lesen jede, bevor sie erscheint, ändern oder löschen Kritik aber nicht." })}
        />
        <div className="wrap grid items-start gap-x-14 gap-y-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section>
            <h2 className="mb-6 text-3xl font-extrabold">{reviews.length > 0 ? text({ en: "Received so far", de: "Bisher bekommen" }) : text({ en: "Be the first", de: "Mach den Anfang" })}</h2>
            {reviews.length === 0 && (
              <p className="max-w-[48ch] text-lg text-foreground/70">{text({ en: "There is no review here yet. We could have made some up. We would rather wait for yours.", de: "Hier steht noch keine Bewertung. Wir hätten welche erfinden können. Lieber warten wir auf deine." })}</p>
            )}
            <ul className="border-t border-border empty:hidden">
              {reviews.map((review) => (
                <li key={review.id} className="border-b border-border py-6">
                  <Stars value={review.rating} label={text({ en: `${review.rating} of 5 stars`, de: `${review.rating} von 5 Sternen` })} />
                  <blockquote className="mt-2.5 text-lg leading-relaxed">{review.message}</blockquote>
                  <p className="mt-3 text-foreground/65">
                    {review.name}
                    {review.server && `, ${review.server}`}
                  </p>
                </li>
              ))}
            </ul>
          </section>
          <ReviewForm />
        </div>
      </main>
      <Footer />
    </div>
  )
}
