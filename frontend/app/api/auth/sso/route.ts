import { NextResponse, type NextRequest } from "next/server"
import { getPrismaClient } from "@/lib/prisma"
import { requireUser } from "@/lib/route-guards"
import { verifyControlPanelGuildAccess } from "@/lib/control-panel-auth"

// One answer for "unknown domain" and "no access", so the endpoint does not
// reveal which domains belong to enterprise customers.
const notConfigured = () =>
  NextResponse.json({ sso_enabled: false, message: "SSO not configured for this domain." }, { status: 404 })

/**
 * SSO settings of a domain. Not public: no login flow calls it (the only
 * login is Discord OAuth and the ACS POST below answers 501), and a public
 * lookup let anyone enumerate enterprise customers by domain. A session is
 * required, and only a caller with access to the guild that owns the domain
 * gets the settings.
 */
export async function GET(request: NextRequest) {
  const domain = request.nextUrl.searchParams.get("domain")?.trim()

  if (!domain) {
    return NextResponse.json({ error: "Missing domain parameter" }, { status: 400 })
  }

  const guard = await requireUser(request)
  if (!guard.ok) return guard.response

  const prisma = getPrismaClient()
  if (!prisma) {
    return NextResponse.json({ error: "Database not configured" }, { status: 500 })
  }

  try {
    const enterpriseConfig = await prisma.enterpriseSetting.findUnique({
      where: { domain },
    })

    if (!enterpriseConfig || !enterpriseConfig.ssoEnabled) {
      return notConfigured()
    }

    const access = await verifyControlPanelGuildAccess(request, guard.discordId, enterpriseConfig.guildId)
    if (!access.ok) {
      return notConfigured()
    }

    const config = (enterpriseConfig.ssoConfig as Record<string, any>) || {}
    return NextResponse.json({
      sso_enabled: true,
      idp_url: config["idp_url"] || null,
      provider: enterpriseConfig.ssoProvider,
      branding: enterpriseConfig.branding,
    })
  } catch (error) {
    console.error("SSO Discovery Error:", error)
    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 })
  }
}

export async function POST() {
  // Handle SAML Assertion Consumer Service (ACS)
  return NextResponse.json({ error: "SSO ACS endpoint requires IDP configuration" }, { status: 501 })
}
