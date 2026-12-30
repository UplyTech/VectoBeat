import { AreaGate } from "@/components/team/area-gate"
import { PanelLookPage } from "@/components/team/panel-look"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <AreaGate area="tickets">{() => <PanelLookPage key={id} id={id} />}</AreaGate>
}
