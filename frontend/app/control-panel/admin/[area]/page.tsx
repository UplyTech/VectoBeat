import type { ReactNode } from "react"
import { notFound } from "next/navigation"
import { AreaGate } from "@/components/team/area-gate"
import { AppealsTool } from "@/components/team/tools/appeals"
import { AutoQueueTool } from "@/components/team/tools/autoqueue"
import { BlogTool } from "@/components/team/tools/blog"
import { BotTool } from "@/components/team/tools/bot"
import { EnterpriseTool } from "@/components/team/tools/enterprise"
import { ForumTool } from "@/components/team/tools/forum"
import { KeysTool } from "@/components/team/tools/keys"
import { LogsTool } from "@/components/team/tools/logs"
import { NewsletterTool } from "@/components/team/tools/newsletter"
import { PlansTool } from "@/components/team/tools/plans"
import { PluginsTool } from "@/components/team/tools/plugins"
import { PrivacyTool } from "@/components/team/tools/privacy"
import { ServersTool } from "@/components/team/tools/servers"
import { SettingsTool } from "@/components/team/tools/settings"
import { SystemTool } from "@/components/team/tools/system"
import { TranslationsTool } from "@/components/team/tools/translations"
import { TestersTool } from "@/components/team/tools/testers"
import { UplytechTool } from "@/components/team/tools/uplytech"
import { may, type TeamArea, type TeamRole } from "@/lib/team/roles"
import { teamSession } from "@/lib/team/session"
import appPackage from "../../../../package.json"

type Tool = (_role: TeamRole, _name: string) => ReactNode
const TOOLS: Partial<Record<TeamArea, Tool>> = {
  translations: (role) => <TranslationsTool mayChange={may(role, "translations", "change")} />,
  forum: () => <ForumTool />,
  testers: () => <TestersTool />,
  appeals: () => <AppealsTool />,
  blog: (_role, name) => <BlogTool me={name} />,
  newsletter: () => <NewsletterTool />,
  plans: (role) => <PlansTool mayChange={may(role, "plans", "change")} />,
  enterprise: () => <EnterpriseTool />,
  privacy: () => <PrivacyTool />,
  bot: () => <BotTool />,
  servers: () => <ServersTool />,
  autoqueue: () => <AutoQueueTool />,
  plugins: () => <PluginsTool />,
  system: (role) => <SystemTool mayChange={may(role, "system", "change")} version={appPackage.version} />,
  logs: () => <LogsTool />,
  keys: () => <KeysTool />,
  settings: () => <SettingsTool />,
  uplytech: () => <UplytechTool />,
}

export default async function ToolPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params
  if (!Object.hasOwn(TOOLS, area)) notFound()
  const id = area as TeamArea
  const { session } = await teamSession()
  return <AreaGate area={id}>{(role) => TOOLS[id]!(role, session?.name ?? "")}</AreaGate>
}
