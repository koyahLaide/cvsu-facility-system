import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isGSOOrAdmin } from '@/lib/permissions'
import { logAudit } from '@/lib/audit'
import { z } from 'zod'
import { Prisma } from '@prisma/client'

class PersonnelConflictError extends Error {
  constructor(public details: string) {
    super('Personnel is already assigned during this time')
  }
}

// Postgres can abort a serializable transaction under concurrent contention
// (P2034). Retry a few times with backoff — this is exactly the double-booking
// scenario the isolation level exists to catch.
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await fn()
    } catch (error) {
      const code = (error as { code?: string }).code
      if (code === 'P2034' && attempt < 4) {
        await new Promise((r) => setTimeout(r, 100 * attempt))
        continue
      }
      throw error
    }
  }
}

const assignSchema = z.object({
  personnelId: z.string().min(1),
  startTime: z.string(),
  endTime: z.string(),
  notes: z.string().optional()
})

const updateTaskSchema = z.object({
  action: z.enum(['start', 'complete', 'cancel']),
  actualEndTime: z.string().optional(),
  notes: z.string().optional()
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isGSOOrAdmin(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: reportId } = await params
    const body = await request.json()
    const data = assignSchema.parse(body)

    const startTime = new Date(data.startTime)
    const endTime = new Date(data.endTime)

    if (isNaN(startTime.getTime()) || isNaN(endTime.getTime()) || startTime >= endTime) {
      return NextResponse.json({ error: 'Invalid schedule: startTime must be before endTime' }, { status: 400 })
    }

    const report = await prisma.report.findUnique({ where: { id: reportId } })
    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 })
    }
    if (report.status !== 'ACKNOWLEDGED' && report.status !== 'IN_PROGRESS') {
      return NextResponse.json(
        { error: 'Report must be ACKNOWLEDGED or IN_PROGRESS to assign personnel' },
        { status: 400 }
      )
    }

    const personnel = await prisma.personnel.findUnique({ where: { id: data.personnelId } })
    if (!personnel) {
      return NextResponse.json({ error: 'Personnel not found' }, { status: 404 })
    }
    if (personnel.status !== 'ACTIVE') {
      return NextResponse.json({ error: 'Personnel is not active' }, { status: 400 })
    }

    const result = await withRetry(() => prisma.$transaction(async (tx) => {
      // Conflict check runs INSIDE a serializable transaction so two
      // concurrent assignments for overlapping slots can't both pass the
      // check and both insert (the previous check-then-insert race).
      const conflict = await tx.taskSchedule.findFirst({
        where: {
          personnelId: data.personnelId,
          status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
          startTime: { lt: endTime },
          endTime: { gt: startTime }
        },
        include: { report: { select: { ticketNumber: true, title: true } } }
      })

      if (conflict) {
        throw new PersonnelConflictError(
          `Conflicts with ${conflict.report.ticketNumber} from ${conflict.startTime.toISOString()} to ${conflict.endTime.toISOString()}`
        )
      }

      // The schema allows only one assignment row per report
      // (@@unique([reportId])), so reassignment must DELETE the old row —
      // marking it COMPLETED and then creating a new one violates the
      // unique constraint (this path used to 500). Past task schedules are
      // kept and closed off; history lives in StatusHistory/audit log.
      const existingAssignment = await tx.personnelAssignment.findUnique({ where: { reportId } })
      if (existingAssignment) {
        await tx.taskSchedule.updateMany({
          where: { reportId, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } },
          data: { status: 'COMPLETED' }
        })
        await tx.personnelAssignment.delete({ where: { id: existingAssignment.id } })
      }

      const assignment = await tx.personnelAssignment.create({
        data: {
          personnelId: data.personnelId,
          reportId,
          assignedById: session.user.id,
          notes: data.notes || null
        }
      })

      const taskSchedule = await tx.taskSchedule.create({
        data: {
          personnelId: data.personnelId,
          reportId,
          startTime,
          endTime,
          notes: data.notes || null
        }
      })

      let updatedReport = report
      if (report.status === 'ACKNOWLEDGED') {
        updatedReport = await tx.report.update({
          where: { id: reportId },
          data: {
            status: 'IN_PROGRESS',
            statusHistory: {
              create: {
                status: 'IN_PROGRESS',
                notes: `Personnel ${personnel.fullName} assigned`,
                changedById: session.user.id
              }
            }
          }
        })
      }

      return { assignment, taskSchedule, updatedReport }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }))

    await logAudit({
      userId: session.user.id,
      action: 'PERSONNEL_ASSIGNED',
      details: `Assigned ${personnel.fullName} (${personnel.employeeId}) to report ${report.ticketNumber}`,
      reportId
    })

    if (report.reporterId) {
      await prisma.notification.create({
        data: {
          title: 'Personnel Assigned',
          message: `${personnel.fullName} has been assigned to your report "${report.title}".`,
          type: 'ASSIGNMENT',
          userId: report.reporterId,
          reportId
        }
      })
    }

    return NextResponse.json(
      {
        assignment: result.assignment,
        taskSchedule: result.taskSchedule,
        personnel: {
          id: personnel.id,
          employeeId: personnel.employeeId,
          fullName: personnel.fullName,
          specialization: personnel.specialization
        },
        report: {
          id: result.updatedReport.id,
          ticketNumber: result.updatedReport.ticketNumber,
          status: result.updatedReport.status
        }
      },
      { status: 201 }
    )
  } catch (error) {
    console.error('[Assign Personnel API] POST error:', error)
    if (error instanceof PersonnelConflictError) {
      return NextResponse.json(
        { error: error.message, details: error.details },
        { status: 409 }
      )
    }
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to assign personnel' }, { status: 500 })
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: reportId } = await params

    if (!isGSOOrAdmin(session.user.role)) {
      const report = await prisma.report.findUnique({ where: { id: reportId } })
      if (!report || report.reporterId !== session.user.id) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
    }

    const assignment = await prisma.personnelAssignment.findFirst({
      where: { reportId, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } },
      orderBy: { assignedAt: 'desc' },
      include: {
        personnel: true,
        assignedBy: { select: { id: true, name: true } }
      }
    })

    if (!assignment) {
      return NextResponse.json({ assignment: null, taskSchedule: null })
    }

    const taskSchedule = await prisma.taskSchedule.findFirst({
      where: { reportId, personnelId: assignment.personnelId, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } },
      orderBy: { createdAt: 'desc' }
    })

    return NextResponse.json({
      assignment: JSON.parse(JSON.stringify(assignment)),
      taskSchedule: JSON.parse(JSON.stringify(taskSchedule))
    })
  } catch (error) {
    console.error('[Assign Personnel API] GET error:', error)
    return NextResponse.json({ error: 'Failed to fetch assignment' }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isGSOOrAdmin(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id: reportId } = await params
    const body = await request.json()
    const data = updateTaskSchema.parse(body)

    const assignment = await prisma.personnelAssignment.findFirst({
      where: { reportId, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } },
      orderBy: { assignedAt: 'desc' }
    })

    if (!assignment) {
      return NextResponse.json({ error: 'No active assignment found for this report' }, { status: 404 })
    }

    const taskSchedule = await prisma.taskSchedule.findFirst({
      where: { reportId, personnelId: assignment.personnelId, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } },
      orderBy: { createdAt: 'desc' }
    })

    let newStatus: 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
    if (data.action === 'start') newStatus = 'IN_PROGRESS'
    else if (data.action === 'complete') newStatus = 'COMPLETED'
    else newStatus = 'CANCELLED'

    const actualEndTime = data.action === 'complete'
      ? (data.actualEndTime ? new Date(data.actualEndTime) : new Date())
      : undefined

    const { resolvedReport } = await prisma.$transaction(async (tx) => {
      await tx.personnelAssignment.update({
        where: { id: assignment.id },
        data: {
          status: newStatus,
          completedAt: data.action === 'complete' ? new Date() : undefined,
          notes: data.notes ?? assignment.notes
        }
      })

      if (taskSchedule) {
        await tx.taskSchedule.update({
          where: { id: taskSchedule.id },
          data: {
            status: newStatus,
            actualEndTime,
            notes: data.notes ?? taskSchedule.notes
          }
        })
      }

      let resolvedReport: { reporterId: string | null; title: string; ticketNumber: string } | null = null

      if (data.action === 'complete') {
        const report = await tx.report.findUnique({ where: { id: reportId } })
        if (report && report.status === 'IN_PROGRESS') {
          await tx.report.update({
            where: { id: reportId },
            data: {
              status: 'RESOLVED',
              resolvedAt: new Date(),
              statusHistory: {
                create: {
                  status: 'RESOLVED',
                  notes: 'Task completed by assigned personnel',
                  changedById: session.user.id
                }
              }
            }
          })
          resolvedReport = {
            reporterId: report.reporterId,
            title: report.title,
            ticketNumber: report.ticketNumber
          }
        }
      } else {
        await tx.statusHistory.create({
          data: {
            reportId,
            status: (await tx.report.findUnique({ where: { id: reportId } }))!.status,
            notes: `Task ${data.action === 'start' ? 'started' : 'cancelled'}`,
            changedById: session.user.id
          }
        })
      }

      return { resolvedReport }
    })

    // The status route notifies the reporter on every manual status change;
    // this path resolves the report as a side effect of task completion, so
    // it needs the same notification to keep both paths to RESOLVED consistent.
    if (resolvedReport?.reporterId) {
      await prisma.notification.create({
        data: {
          title: 'Report resolved',
          message: `${resolvedReport.ticketNumber} “${resolvedReport.title}” has been resolved.`,
          type: 'REPORT_UPDATE',
          userId: resolvedReport.reporterId,
          reportId
        }
      })
    }

    await logAudit({
      userId: session.user.id,
      action: `TASK_${data.action.toUpperCase()}`,
      details: `Task ${data.action} for assignment on report ${reportId}`,
      reportId
    })

    return NextResponse.json({ success: true, status: newStatus })
  } catch (error) {
    console.error('[Assign Personnel API] PATCH error:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update task' }, { status: 500 })
  }
}
