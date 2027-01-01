/** Requests to the success team, in the form of the website. */

type PrismaSuccessPodEvent = {
  id: string
  requestId: string
  kind: string
  note: string | null
  actor: string | null
  actorId: string | null
  createdAt: Date
}

type PrismaSuccessPodRequest = {
  id: string
  guildId: string
  guildName: string | null
  tier: string | null
  contact: string | null
  summary: string
  status: string
  assignedTo: string | null
  assignedContact: string | null
  submittedAt: Date
  acknowledgedAt: Date | null
  scheduledAt: Date | null
  scheduledFor: Date | null
  resolvedAt: Date | null
  resolutionNote: string | null
  createdBy: string | null
  updatedAt: Date
  timelineEntries: PrismaSuccessPodEvent[]
}

export type SuccessPodTimelineEntry = {
  id: string
  requestId: string
  kind: string
  note: string | null
  actor: string | null
  actorId: string | null
  createdAt: string
}

export type SuccessPodRequestRecord = {
  id: string
  guildId: string
  guildName: string | null
  tier: string | null
  contact: string | null
  summary: string
  status: string
  assignedTo: string | null
  assignedContact: string | null
  submittedAt: string
  acknowledgedAt: string | null
  scheduledAt: string | null
  scheduledFor: string | null
  resolvedAt: string | null
  resolutionNote: string | null
  createdBy: string | null
  timeline: SuccessPodTimelineEntry[]
}

const mapSuccessPodEvent = (entry: PrismaSuccessPodEvent): SuccessPodTimelineEntry => ({
  id: entry.id,
  requestId: entry.requestId,
  kind: entry.kind,
  note: entry.note,
  actor: entry.actor,
  actorId: entry.actorId,
  createdAt: entry.createdAt.toISOString(),
})

export const mapSuccessPodRequest = (row: PrismaSuccessPodRequest): SuccessPodRequestRecord => ({
  id: row.id,
  guildId: row.guildId,
  guildName: row.guildName,
  tier: row.tier,
  contact: row.contact,
  summary: row.summary,
  status: row.status,
  assignedTo: row.assignedTo,
  assignedContact: row.assignedContact,
  submittedAt: row.submittedAt.toISOString(),
  acknowledgedAt: row.acknowledgedAt ? row.acknowledgedAt.toISOString() : null,
  scheduledAt: row.scheduledAt ? row.scheduledAt.toISOString() : null,
  scheduledFor: row.scheduledFor ? row.scheduledFor.toISOString() : null,
  resolvedAt: row.resolvedAt ? row.resolvedAt.toISOString() : null,
  resolutionNote: row.resolutionNote,
  createdBy: row.createdBy,
  timeline: row.timelineEntries
    .slice()
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map(mapSuccessPodEvent),
})
