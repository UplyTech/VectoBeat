import { AreaGate } from "@/components/team/area-gate"
import { ErrorPage } from "@/components/team/error-page"
import { mayReport } from "@/lib/team/roles"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <AreaGate area="errors">{(role) => <ErrorPage key={id} id={id} mayReport={mayReport(role)} />}</AreaGate>
}
