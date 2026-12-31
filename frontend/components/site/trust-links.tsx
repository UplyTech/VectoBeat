import { domainCheck, reviewPlaces } from "@/lib/reviews"
import { getText } from "@/lib/ui-language-server"

const button = { target: "_blank", rel: "noopener noreferrer", className: "btn btn-sm btn-line" }

/**
 * Where else you can read about VectoBeat. Plain links instead of the badges of these services,
 * whose scripts and pictures would tell them about every visitor. Without an address nothing shows.
 */
export async function TrustLinks() {
  const [text, places, check] = [await getText(), reviewPlaces(), domainCheck()]
  return (
    <>
      {places.length > 0 && (
        <p className="mt-6 flex flex-wrap items-center gap-3 text-foreground/75">
          {text({ en: "You can also write here:", de: "Du kannst auch hier schreiben:" })}
          {places.map((place) => <a key={place.name} href={place.url} {...button}>{place.name}</a>)}
        </p>
      )}
      {check && (
        <p className="mt-6 flex flex-wrap items-center gap-3 text-foreground/75">
          {text({ en: "Others check whether our website is safe:", de: "Ob unsere Website sicher ist, prüfen andere:" })}
          <a href={check} {...button}>Gridinsoft</a>
        </p>
      )}
    </>
  )
}
