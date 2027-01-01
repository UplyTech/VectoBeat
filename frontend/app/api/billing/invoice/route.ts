import { NextRequest, NextResponse } from "next/server"
import { getUserContact, getUserRole } from "@/lib/db"
import { isStaffRole, requireUser } from "@/lib/route-guards"
import { requestLanguage } from "@/lib/email-language"
import { retrieveFromCheckout, retrieveFromSubscription } from "./_parts/stripe"
import { drawInvoice } from "./_parts/draw"
import { stripIdentifierPrefix } from "./_parts/company"

export async function GET(request: NextRequest) {
  try {
    const url = new URL(request.url)
    const sessionId = url.searchParams.get("sessionId")
    const subscriptionId = url.searchParams.get("subscriptionId")
    if (!sessionId && !subscriptionId) {
      return NextResponse.json({ error: "sessionId or subscriptionId is required" }, { status: 400 })
    }

    // The PDF holds name, email and postal address: only for the paying
    // account (its Stripe customer) or staff. Links send the session cookies.
    const guard = await requireUser(request)
    if (!guard.ok) return guard.response

    const invoiceData = sessionId ? await retrieveFromCheckout(sessionId) : await retrieveFromSubscription(subscriptionId!)
    if (!invoiceData) {
      return NextResponse.json({ error: "Unable to load invoice data." }, { status: 404 })
    }
    const ownCustomerId = (await getUserContact(guard.discordId)).stripeCustomerId
    const isOwner = Boolean(ownCustomerId) && invoiceData.customerId === ownCustomerId
    if (!isOwner && !isStaffRole(await getUserRole(guard.discordId))) {
      return NextResponse.json({ error: "Unable to load invoice data." }, { status: 404 })
    }

    const doc = await drawInvoice(invoiceData, requestLanguage(request))
    const fileSuffix = (stripIdentifierPrefix(invoiceData.invoiceNumber) || invoiceData.invoiceNumber || "invoice")
      .replace(/[^A-Za-z0-9-]/g, "")
      .toLowerCase()
    const pdfBytes = await doc.save()
    return new NextResponse(Buffer.from(pdfBytes), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="vectobeat-invoice-${fileSuffix || "details"}.pdf"`,
      },
    })
  } catch (error) {
    console.error("[VectoBeat] Invoice generation failed:", error)
    return NextResponse.json({ error: "Unable to generate invoice" }, { status: 500 })
  }
}
