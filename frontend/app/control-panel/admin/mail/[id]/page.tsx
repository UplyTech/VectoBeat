import { AreaGate } from "@/components/team/area-gate"
import { MailPage } from "@/components/team/mail"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return <AreaGate area="mail">{() => <MailPage key={id} id={id} />}</AreaGate>
}
