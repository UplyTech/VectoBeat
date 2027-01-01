/** Everything the PDF is made of. */
import { getFullUserData, getStoredUserProfile } from "@/lib/db"
import { PdfGenerator } from "@/lib/pdf-generator"
import { exportRecords } from "@/lib/account-records"
import { readMusicStats, readPersonalAuto } from "@/lib/personal-stats"
import { exportConnections } from "@/lib/connections/own-data"
import { exportCommunity } from "@/lib/community/own-data"

export type Book = {
  gen: PdfGenerator
  say: (en: string, de: string) => string
  yesNo: (value: unknown) => string
  onOff: (value: unknown) => string
  formatDate: (date: Date | string | null | undefined) => string
  userData: NonNullable<Awaited<ReturnType<typeof getFullUserData>>>
  storedProfile: Awaited<ReturnType<typeof getStoredUserProfile>>
  music: Awaited<ReturnType<typeof readMusicStats>>
  voice: Awaited<ReturnType<typeof readPersonalAuto>>
  communityData: Awaited<ReturnType<typeof exportCommunity>> | null
  connections: Awaited<ReturnType<typeof exportConnections>> | null
  records: Awaited<ReturnType<typeof exportRecords>> | null
}
