import { AreaGate } from "@/components/team/area-gate"
import { IssueList } from "@/components/team/issue-list"
import { may } from "@/lib/team/roles"

export default async function GitHubPage({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const show = (await searchParams).show === "pulls" ? "pulls" : "issues"
  return <AreaGate area="github">{(role) => <IssueList key={show} start={show} mayChange={may(role, "github", "change")} />}</AreaGate>
}
