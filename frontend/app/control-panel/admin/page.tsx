import { AreaGate } from "@/components/team/area-gate"
import { TodayPage } from "@/components/team/today"
import { may } from "@/lib/team/roles"

export default function Page() {
  return <AreaGate area="today">{(role) => <TodayPage mayLog={may(role, "logs")} />}</AreaGate>
}
