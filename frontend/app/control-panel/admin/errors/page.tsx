import { AreaGate } from "@/components/team/area-gate"
import { ErrorList } from "@/components/team/error-list"

export default function ErrorsPage() {
  return <AreaGate area="errors">{() => <ErrorList />}</AreaGate>
}
