import { type NextRequest, NextResponse } from "next/server"

/** Token from the form body (button on /newsletter) or the query (one-click URL). */
export const readNewsletterToken = async (request: NextRequest) => {
  let form: FormData | null = null
  try {
    form = await request.formData()
  } catch {
    form = null
  }
  const fromForm = form?.get("token")
  const token = typeof fromForm === "string" && fromForm ? fromForm : request.nextUrl.searchParams.get("token")
  const oneClick = form?.get("List-Unsubscribe") === "One-Click"
  return { token, oneClick }
}

export const newsletterStatusRedirect = (request: NextRequest, status: "confirmed" | "unsubscribed" | "invalid") =>
  // Behind Traefik the request origin is the container address; the public
  // URL comes from NEXT_PUBLIC_URL when it is set.
  NextResponse.redirect(new URL(`/newsletter?status=${status}`, process.env.NEXT_PUBLIC_URL || request.nextUrl.origin), 303)
