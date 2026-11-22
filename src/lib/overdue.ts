// A ticket that blows past the resolution date GSO itself promised is urgent by
// definition, but nothing in the workflow promoted it: it sat in the normal
// queue while the deadline quietly passed and the reporter waited. This raises
// the priority to URGENT once that promised date is behind us, so the ticket
// shows up in the urgent banner and the urgent queue.
//
// "Past due" is read from `estimatedResolution` only — the date a GSO staff
// member actually committed to. Tickets without one are never escalated: nobody
// has promised a date, so a priority bump would be an invention rather than a
// missed commitment, and an old backlog would otherwise all turn urgent at once.
//
// It runs on the GSO/admin read path instead of a cron job: there is no
// scheduler in this deployment, and a stored "overdue" flag would need a schema
// field plus a job to clear it. Escalation only ever raises priority (never
// lowers it) and skips reports that are already URGENT, so repeated calls are
// no-ops. The bell is left alone on purpose — the urgent banner already counts
// these tickets, and a notice per ticket would bury the status changes the bell
// exists to show.
import { prisma } from '@/lib/db'
import { ReportStatus } from '@prisma/client'

const OPEN_STATUSES: ReportStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'FORWARDED_TO_GSO',
  'ACKNOWLEDGED',
  'IN_PROGRESS'
]

// One page load can see a big backlog; cap the batch so a single read never
// turns into an unbounded write.
const MAX_ESCALATIONS = 25

export async function escalateOverdueReports(): Promise<number> {
  const now = new Date()

  const overdue = await prisma.report.findMany({
    where: {
      status: { in: OPEN_STATUSES },
      priority: { not: 'URGENT' },
      // Only a committed date can be missed; the filter runs in the query so a
      // batch of old undated tickets can never crowd out a genuinely late one.
      estimatedResolution: { not: null, lt: now }
    },
    select: { id: true },
    orderBy: { estimatedResolution: 'asc' },
    take: MAX_ESCALATIONS
  })

  if (overdue.length === 0) return 0

  await prisma.report.updateMany({
    where: { id: { in: overdue.map((report) => report.id) } },
    data: { priority: 'URGENT' }
  })

  return overdue.length
}
