import { AreaGate } from "@/components/team/area-gate"
import { PeopleSearch } from "@/components/team/people"

export default function PeoplePage() {
  return <AreaGate area="people">{() => <PeopleSearch />}</AreaGate>
}
