"use client"

import type { IssueDetail } from "@/lib/team/github"
import { useText } from "@/lib/ui-language"
import { BackLink, State, useTeamData } from "./parts"
import { Detail, type Rights } from "./issue-page/detail"

export function IssuePage({ number, ...rights }: { number: string } & Rights) {
  const text = useText()
  const { data, failed, reload } = useTeamData<IssueDetail>(`/api/team/github/${number}`)
  return (
    <>
      <BackLink href={`/control-panel/admin/github${data?.pull ? "?show=pulls" : ""}`}>{data?.pull ? text({ en: "All changes", de: "Alle Änderungen" }) : text({ en: "All tasks", de: "Alle Aufgaben" })}</BackLink>
      <State data={data} failed={failed} onRetry={reload}>
        {data && <Detail issue={data} reload={reload} {...rights} />}
      </State>
    </>
  )
}
