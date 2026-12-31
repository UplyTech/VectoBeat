import { AreaGate } from "@/components/team/area-gate"
import { IssuePage } from "@/components/team/issue-page"
import { may, mayMerge } from "@/lib/team/roles"

export default async function Page({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params
  return <AreaGate area="github">{(role) => <IssuePage key={number} number={number} mayChange={may(role, "github", "change")} mayMerge={mayMerge(role)} />}</AreaGate>
}
