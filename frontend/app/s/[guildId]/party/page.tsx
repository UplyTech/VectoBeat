import { notFound } from "next/navigation"
import { PartyView } from "@/components/party/party-view"
import { partyMetadata } from "@/components/party/metadata"

export const generateMetadata = partyMetadata

export default async function Page({ params }: { params: Promise<{ guildId: string }> }) {
  const { guildId } = await params
  if (!/^\d{1,20}$/.test(guildId)) notFound()
  return <PartyView guildId={guildId} source="members" />
}
