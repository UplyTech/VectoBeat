import { AreaGate } from "@/components/team/area-gate"
import { TicketList } from "@/components/team/tickets"

export default async function TicketsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams
  return <AreaGate area="tickets">{() => <TicketList key={q} search={q} />}</AreaGate>
}
