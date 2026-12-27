import { AreaGate } from "@/components/team/area-gate"
import { TicketPage } from "@/components/team/ticket"
import { may, mayReport } from "@/lib/team/roles"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <AreaGate area="tickets">{(role) => <TicketPage key={id} id={id} mayPeople={may(role, "people")} mayReport={mayReport(role)} />}</AreaGate>
}
