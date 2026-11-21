// A ticket that stops moving is the one that gets forgotten: a newer report
// pushes it off the top of the queue and nobody notices it never progressed.
// Sorting alone can't fix that, because the earlier ticket is *already* lower
// in the list. So when the bell polls, any open report that has not changed for
// an hour or more earns one reminder per elapsed time band (1h, 4h, 24h).
// The band is stored as the notification type, which is also the dedupe key —
// the same report cannot post the same band twice, and a report stuck for a day
// scrubs straight to the 24h reminder instead of stacking three notices.
import { prisma } from '@/lib/db'
import { ReportStatus } from '@prisma/client'
import { isGSOOrAdmin } from '@/lib/permissions'

const BANDS = [
  { type: 'STALE_1H', hours: 1, label: '1 hour' },
  { type: 'STALE_4H', hours: 4, label: '4 hours' },
  { type: 'STALE_24H', hours: 24, label: '24 hours' }
] as const

// Closed outcomes need no chasing; everything else is still somebody's job.
const OPEN_STATUSES: ReportStatus[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'FORWARDED_TO_GSO',
  'ACKNOWLEDGED',
  'IN_PROGRESS'
]

const STATUS_LABEL: Record<string, string> = {
  SUBMITTED: 'submitted',
  UNDER_REVIEW: 'under review',
  FORWARDED_TO_GSO: 'forwarded to GSO',
  ACKNOWLEDGED: 'acknowledged',
  IN_PROGRESS: 'in progress'
}

// First poll after a quiet weekend can match a whole backlog; cap the burst so
// the panel stays readable instead of turning into a wall of identical
// reminders — the complaint that got this feature requested in the first place.
const MAX_PER_POLL = 3
const MAX_UNREAD_STALE = 4

export async function ensureStaleReportNotifications(user: {
  id: string
  role: string
}): Promise<void> {
  if (!isGSOOrAdmin(user.role)) return

  const now = Date.now()
  const staleReports = await prisma.report.findMany({
    where: {
      status: { in: OPEN_STATUSES },
      updatedAt: { lte: new Date(now - 3_600_000) }
    },
    select: { id: true, ticketNumber: true, title: true, status: true, updatedAt: true },
    orderBy: { updatedAt: 'asc' },
    take: 40
  })

  if (staleReports.length === 0) return

  const unreadReminders = await prisma.notification.count({
    where: { userId: user.id, type: { startsWith: 'STALE' }, isRead: false }
  })
  // Four waiting reports is already a strong enough nudge; adding a fifth on
  // every poll would bury the status changes the bell exists to show.
  if (unreadReminders >= MAX_UNREAD_STALE) return
  // Budget the remainder, so a poll can never push the count past the ceiling
  // (the previous per-poll cap alone allowed one extra batch to slip in).
  const budget = Math.min(MAX_PER_POLL, MAX_UNREAD_STALE - unreadReminders)

  const alreadySent = await prisma.notification.findMany({
    where: {
      userId: user.id,
      type: { startsWith: 'STALE' },
      reportId: { in: staleReports.map((report) => report.id) }
    },
    select: { reportId: true, type: true }
  })
  const sent = new Set(alreadySent.map((n) => `${n.reportId}|${n.type}`))

  const rows: {
    title: string
    message: string
    type: string
    userId: string
    reportId: string
  }[] = []

  for (const report of staleReports) {
    const hours = (now - report.updatedAt.getTime()) / 3_600_000
    // Past two days an hour count stops being readable, so switch to days.
    const age = hours >= 48 ? `${Math.floor(hours / 24)}d` : `${Math.floor(hours)}h`
    // Highest band reached, so a long-stalled report doesn't replay 1h then 4h.
    const band = [...BANDS].reverse().find((candidate) => hours >= candidate.hours)
    if (!band) continue
    if (sent.has(`${report.id}|${band.type}`)) continue

    rows.push({
      title: `Report waiting ${band.label}+`,
      message: `${report.ticketNumber} “${report.title}” hasn’t moved in ${age} and is still ${
        STATUS_LABEL[report.status] ?? report.status.toLowerCase()
      }.`,
      type: band.type,
      userId: user.id,
      reportId: report.id
    })

    if (rows.length >= budget) break
  }

  if (rows.length > 0) {
    await prisma.notification.createMany({ data: rows })
  }
}
