import { AlwaysOnPage } from "@/components/team/always-on"
import { AreaGate } from "@/components/team/area-gate"

export default function Page() {
  return <AreaGate area="people">{() => <AlwaysOnPage />}</AreaGate>
}
