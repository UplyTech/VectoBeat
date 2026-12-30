import { AreaGate } from "@/components/team/area-gate"
import { NewIssue } from "@/components/team/new-issue"
import { may } from "@/lib/team/roles"

export default async function Page({ searchParams }: { searchParams: Promise<{ ticket?: string; error?: string }> }) {
  const { ticket, error } = await searchParams
  return <AreaGate area="github">{(role) => <NewIssue ticket={may(role, "tickets") ? ticket : undefined} error={may(role, "errors") ? error : undefined} mayAnything={may(role, "github", "change")} />}</AreaGate>
}
