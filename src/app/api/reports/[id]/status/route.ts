import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isFaculty, isGSOOrAdmin } from '@/lib/permissions'
import { logAudit } from '@/lib/audit'
import { ReportStatus } from '@prisma/client'

// Readable wording for notifications — a reporter should see "acknowledged",
// not the raw enum that used to leak into the bell as "ACKNOWLEDGED".
const STATUS_LABEL: Record<string, string> = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under review',
  FORWARDED_TO_GSO: 'Forwarded to GSO',
  ACKNOWLEDGED: 'Acknowledged',
  IN_PROGRESS: 'In progress',
  RESOLVED: 'Resolved',
  REJECTED: 'Rejected',
  CLOSED: 'Closed'
}

const statusLabel = (status: string) =>
  STATUS_LABEL[status] ?? status.replace(/_/g, ' ').toLowerCase()

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const { status, notes, assignedToId, estimatedResolution } = body

    if (!Object.values(ReportStatus).includes(status)) {
      return NextResponse.json({ error: 'Invalid status' }, { status: 400 })
    }

    // Get current report
    const currentReport = await prisma.report.findUnique({
      where: { id }
    })

    if (!currentReport) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 })
    }

    // Check permissions based on role
    const facultyStatuses = ['UNDER_REVIEW', 'FORWARDED_TO_GSO']
    if (isFaculty(session.user.role)) {
      if (!facultyStatuses.includes(status)) {
        return NextResponse.json({ error: 'Staff can only set UNDER_REVIEW or FORWARDED_TO_GSO' }, { status: 403 })
      }
      if (currentReport.departmentId !== session.user.departmentId) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
    } else if (!isGSOOrAdmin(session.user.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Update report status
    const updateData: Record<string, unknown> = {
      status,
      statusHistory: {
        create: {
          status,
          notes,
          changedById: session.user.id
        }
      }
    }

    // The date GSO promises the reporter is what makes a ticket "past due"
    // later, so it is accepted here alongside the status it belongs to.
    if (estimatedResolution !== undefined) {
      if (!isGSOOrAdmin(session.user.role)) {
        return NextResponse.json(
          { error: 'Only GSO staff can set a resolution target' },
          { status: 403 }
        )
      }
      if (estimatedResolution === null || estimatedResolution === '') {
        updateData.estimatedResolution = null
      } else {
        const target = new Date(estimatedResolution)
        if (isNaN(target.getTime())) {
          return NextResponse.json({ error: 'Invalid resolution target date' }, { status: 400 })
        }
        updateData.estimatedResolution = target
      }
    }

    if (assignedToId) {
      const assignee = await prisma.user.findUnique({ where: { id: assignedToId } })
      if (!assignee || !isGSOOrAdmin(assignee.role)) {
        return NextResponse.json({ error: 'assignedToId must be a valid GSO staff or admin user' }, { status: 400 })
      }
      updateData.assignedToId = assignedToId
    }

    if (status === 'RESOLVED') {
      updateData.resolvedAt = new Date()
    }

    if (status === 'CLOSED') {
      updateData.closedAt = new Date()
    }

    const report = await prisma.$transaction(async (tx) => {
      const updated = await tx.report.update({
        where: { id },
        data: updateData,
        include: {
          department: true,
          statusHistory: {
            include: {
              changedBy: { select: { id: true, name: true, role: true } }
            },
            orderBy: { createdAt: 'desc' }
          }
        }
      })

      // Closing a report must also close its worker task — previously only
      // the task-completion button did, so reports resolved through this
      // route left workers stuck "On Task" on schedules that ended long ago.
      // REJECTED is included: leaving a task live on a rejected report left an
      // un-dismissable "Past Due" badge on the worker, pointing at a report the
      // GSO dashboard no longer surfaces anywhere.
      if (status === 'RESOLVED' || status === 'CLOSED' || status === 'REJECTED') {
        await tx.taskSchedule.updateMany({
          where: { reportId: id, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } },
          data: { status: 'COMPLETED', actualEndTime: new Date() }
        })
        await tx.personnelAssignment.updateMany({
          where: { reportId: id, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } },
          data: { status: 'COMPLETED', completedAt: new Date() }
        })
      }

      return updated
    })

    await logAudit({
      userId: session.user.id,
      action: 'REPORT_STATUS_CHANGED',
      details: `${currentReport.status} → ${status}${notes ? `: ${notes}` : ''}`,
      reportId: id
    })

    // The report just moved, so any "still waiting" reminders for it are
    // obsolete. Removing them (rather than marking them read) also lets the
    // report earn a fresh 1h reminder if it stalls again later.
    await prisma.notification.deleteMany({
      where: { reportId: id, type: { startsWith: 'STALE' } }
    })

    // Create notification for reporter if not anonymous
    if (currentReport.reporterId) {
      await prisma.notification.create({
        data: {
          title: `Report ${statusLabel(status).toLowerCase()}`,
          message: `${currentReport.ticketNumber} “${currentReport.title}” — ${statusLabel(
            status
          ).toLowerCase()}${notes ? `: ${notes}` : ''}.`,
          type: 'REPORT_UPDATE',
          userId: currentReport.reporterId,
          reportId: id
        }
      })
    }

    return NextResponse.json(report)
  } catch (error) {
    console.error('Error updating report status:', error)
    return NextResponse.json(
      { error: 'Failed to update report status' },
      { status: 500 }
    )
  }
}