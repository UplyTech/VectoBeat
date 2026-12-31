import { AreaGate } from "@/components/team/area-gate"
import { MailList } from "@/components/team/mail"

export default function MailsPage() {
  return <AreaGate area="mail">{() => <MailList />}</AreaGate>
}
