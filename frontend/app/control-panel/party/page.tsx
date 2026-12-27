import { notFound } from "next/navigation"
import { PartyView } from "@/components/party/party-view"
import { partyMetadata } from "@/components/party/metadata"

export const generateMetadata = partyMetadata

export default async function Page({ searchParams }: { searchParams: Promise<{ guild?: string }> }) {
  const { guild } = await searchParams
  if (!guild || !/^\d{1,20}$/.test(guild)) notFound()
  return <PartyView guildId={guild} source="panel" />
}
