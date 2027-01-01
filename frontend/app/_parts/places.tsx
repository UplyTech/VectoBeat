/** What kind of server it is. */
import type { PageText } from "@/lib/ui-language-server"
import Link from "next/link"
import { Prop3D, type PropName } from "@/components/site/prop-3d"
import { Words } from "@/components/site/words"
import { LINKS } from "@/lib/site-links"

export const HomePlaces = ({ text, places }: { text: PageText; places: Array<(typeof LINKS)["gaming"] & { object: PropName, line: string }> }) => (
  <section className="wrap pt-28">
    <h2 className="max-w-[18ch] text-4xl font-extrabold sm:text-6xl"><Words>{text({ en: "What is your server about?", de: "Worum geht es auf deinem Server?" })}</Words></h2>
    <ul className="mt-10 grid gap-4 md:grid-cols-6">
      {places.map((place, i) => (
        <li key={place.href} className={["md:col-span-4", "md:col-span-2", "md:col-span-6"][i]}>
          <Link href={place.href} className={`group relative flex h-full min-h-72 flex-col justify-end overflow-hidden rounded-2xl p-6 sm:p-8 ${["bg-[#6d3bd1] text-white", "bg-[#4a2494] text-white", "bg-[#2b1459] text-white md:min-h-64"][i]}`}>
            <Prop3D name={place.object} className={`absolute transition-transform duration-500 group-hover:-translate-y-2 ${["-right-6 -top-8 w-72 sm:-top-6 sm:w-80", "-right-5 -top-6 w-56 md:-top-4 md:w-48", "-right-4 -top-14 w-56 sm:-top-10 sm:w-80"][i]}`} />
            <span className="font-display relative block text-3xl font-extrabold sm:text-4xl">{text(place.label)}</span>
            <span className="relative mt-1.5 block max-w-[34ch] text-lg opacity-90">{place.line}</span>
          </Link>
        </li>
      ))}
    </ul>
  </section>
)
