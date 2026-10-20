// One-off sweep (ran 2026-10-20): reports resolved/closed through the manual
// status route never closed their worker task schedules, leaving workers
// stuck "On Task" on windows that ended long ago. The status route now closes
// them going forward; this script fixes the rows that already went stale.
// Safe to re-run: only active schedules on terminal reports are touched.
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  const now = new Date()

  const staleSchedules = await prisma.taskSchedule.findMany({
    where: {
      status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
      endTime: { lt: now },
      report: { status: { in: ['RESOLVED', 'CLOSED'] } }
    },
    select: { id: true, personnelId: true, reportId: true }
  })

  console.log(`Stale active schedules on resolved/closed reports: ${staleSchedules.length}`)
  if (staleSchedules.length > 0) {
    const ids = staleSchedules.map((s) => s.id)
    const upd = await prisma.taskSchedule.updateMany({
      where: { id: { in: ids } },
      data: { status: 'COMPLETED', actualEndTime: now }
    })
    console.log(`  schedules -> COMPLETED: ${upd.count}`)

    const reportIds = [...new Set(staleSchedules.map((s) => s.reportId))]
    const asn = await prisma.personnelAssignment.updateMany({
      where: { reportId: { in: reportIds }, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } },
      data: { status: 'COMPLETED', completedAt: now }
    })
    console.log(`  assignments -> COMPLETED: ${asn.count}`)
  }

  const remaining = await prisma.taskSchedule.count({
    where: { status: { in: ['SCHEDULED', 'IN_PROGRESS'] }, endTime: { lt: now }, report: { status: { in: ['RESOLVED', 'CLOSED'] } } }
  })
  console.log(`Remaining stale rows (expect 0): ${remaining}`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
