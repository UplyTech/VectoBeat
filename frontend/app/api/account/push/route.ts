import { type NextRequest, NextResponse } from "next/server"
import { answer, community } from "@/lib/community/core"
import { listDevices, removeDevice, saveDevice } from "@/lib/push/devices"
import { deliver, pushReady } from "@/lib/push/send"
import { requireUser } from "@/lib/route-guards"
import { isJsonRequest, isSameOriginRequest } from "@/lib/same-origin"
import { setting } from "@/lib/settings"

const show = async (discordId: string) => ({ devices: await listDevices(discordId), publicKey: pushReady() ? setting("PUSH_VAPID_PUBLIC_KEY") : null })

/** Push messages of the signed-in person: which devices, and what each of them wants to hear. */
export async function GET(request: NextRequest) {
  const guard = await requireUser(request)
  if (!guard.ok) return guard.response
  return answer(() => show(guard.discordId))
}

export async function POST(request: NextRequest) {
  if (!isSameOriginRequest(request) || !isJsonRequest(request)) return NextResponse.json({ error: "cross_origin_forbidden" }, { status: 403 })
  const input = await request.json().catch(() => ({}))
  const guard = await requireUser(request, input.discordId)
  if (!guard.ok) return guard.response
  return answer(async () => {
    if (typeof input.remove === "string") await removeDevice(guard.discordId, input.remove)
    else if (typeof input.test === "string") {
      const rows = await community().pushDevice.findMany({ where: { discordId: guard.discordId, endpointHash: input.test } })
      await deliver(rows, { title: { en: "This is how it looks", de: "So sieht es aus" }, body: { en: "Messages from VectoBeat arrive on this device.", de: "Mitteilungen von VectoBeat kommen auf diesem Gerät an." }, url: "/account?tab=notifications", tag: "test", lives: 60 })
    } else await saveDevice(guard.discordId, input)
    return show(guard.discordId)
  })
}
