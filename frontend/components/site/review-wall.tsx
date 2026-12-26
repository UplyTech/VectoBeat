import { listPublishedReviews } from "@/lib/reviews"
import { getText } from "@/lib/ui-language-server"
import { LINKS } from "@/lib/site-links"
import { SmartLink } from "./smart-link"
import { Stars } from "./stars"

/** Shows released reviews. As long as there are none, it asks for the first one. */
export async function ReviewWall({ className, limit = 3, atLeast = 0 }: { className?: string; limit?: number; /** Show nothing below this number of reviews. */ atLeast?: number }) {
  const [text, reviews] = await Promise.all([getText(), listPublishedReviews(limit)])
  if (reviews.length < atLeast) return null
  return (
    <section className={className}>
      {reviews.length === 0 ? (
        <div className="grid items-center gap-6 border-y border-border py-10 md:grid-cols-[minmax(0,1fr)_auto]">
          <div>
            <h2 className="text-3xl font-extrabold sm:text-4xl">{text({ en: "Using VectoBeat already?", de: "Nutzt du VectoBeat schon?" })}</h2>
            <p className="mt-3 max-w-[58ch] text-lg text-foreground/70">
              {text({
                en: "Tell others how it does on your server. We only show reviews that people really sent us, good ones and bad ones.",
                de: "Erzähl anderen, wie es auf deinem Server läuft. Wir zeigen nur Bewertungen, die uns wirklich jemand geschickt hat, gute wie schlechte.",
              })}
            </p>
          </div>
          <SmartLink link={LINKS.reviews} className="btn btn-lg btn-line">
            {text({ en: "Write a review", de: "Bewertung schreiben" })}
          </SmartLink>
        </div>
      ) : (
        <>
          <h2 className="text-4xl font-extrabold sm:text-5xl">{text({ en: "What server owners write", de: "Was Serverbesitzer schreiben" })}</h2>
          <ul className="mt-8 columns-1 gap-5 md:columns-2 lg:columns-3">
            {reviews.map((review) => (
              <li key={review.id} className="mb-5 break-inside-avoid rounded-xl border border-border bg-card p-6">
                <Stars value={review.rating} label={text({ en: `${review.rating} of 5 stars`, de: `${review.rating} von 5 Sternen` })} />
                <blockquote className="mt-3 text-lg leading-relaxed text-foreground/90">{review.message}</blockquote>
                <p className="mt-4 font-semibold">{review.name}</p>
                {review.server && <p className="text-foreground/60">{review.server}</p>}
              </li>
            ))}
          </ul>
          <SmartLink link={LINKS.reviews} className="btn btn-line mt-4">
            {text({ en: "All reviews", de: "Alle Bewertungen" })}
          </SmartLink>
        </>
      )}
    </section>
  )
}
