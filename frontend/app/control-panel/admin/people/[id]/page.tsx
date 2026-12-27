import { AreaGate } from "@/components/team/area-gate"
import { PersonPage } from "@/components/team/people"
import { may, mayGiveRoles } from "@/lib/team/roles"
import { teamSession } from "@/lib/team/session"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { session } = await teamSession()
  return <AreaGate area="people">{(role) => <PersonPage key={id} id={id} me={session?.id ?? ""} mayRoles={mayGiveRoles(role)} mayBans={may(role, "appeals")} />}</AreaGate>
}
