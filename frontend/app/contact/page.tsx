import { permanentRedirect } from "next/navigation"

/** Contact and support are one page. Old links keep working. */
export default function ContactPage() {
  permanentRedirect("/support-desk#contact")
}
