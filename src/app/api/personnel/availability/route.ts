import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isGSOOrAdmin } from '@/lib/permissions'
import { Specialization, Prisma } from '@prisma/client'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isGSOOrAdmin(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const startTimeParam = searchParams.get('startTime')
    const endTimeParam = searchParams.get('endTime')
    const personnelId = searchParams.get('personnelId')
    const specialization = searchParams.get('specialization')

    if (!startTimeParam || !endTimeParam) {
      return NextResponse.json({ error: 'startTime and endTime are required' }, { status: 400 })
    }

    const startTime = new Date(startTimeParam)
    const endTime = new Date(endTimeParam)

    if (isNaN(startTime.getTime()) || isNaN(endTime.getTime()) || startTime >= endTime) {
      return NextResponse.json({ error: 'Invalid time range' }, { status: 400 })
    }

    const where: Prisma.PersonnelWhereInput = personnelId
      ? { id: personnelId }
      : { status: 'ACTIVE', ...(specialization ? { specialization: specialization as Specialization } : {}) }

    const personnelList = await prisma.personnel.findMany({ where })

    // One query for all conflicting tasks instead of one per worker — see the
    // matching fix in /api/personnel for why (connection_limit=1 pool).
    const activeIds = personnelList.filter((p) => p.status === 'ACTIVE').map((p) => p.id)
    const conflicts = activeIds.length === 0
      ? []
      : await prisma.taskSchedule.findMany({
          where: {
            personnelId: { in: activeIds },
            status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
            startTime: { lt: endTime },
            endTime: { gt: startTime }
          },
          include: { report: { select: { ticketNumber: true, title: true } } }
        })

    const conflictByPersonnel = new Map<string, (typeof conflicts)[number]>()
    for (const c of conflicts) {
      if (!conflictByPersonnel.has(c.personnelId)) conflictByPersonnel.set(c.personnelId, c)
    }

    const results = personnelList.map((p) => {
      if (p.status !== 'ACTIVE') {
        return { personnelId: p.id, available: false, reason: 'Personnel is not active' }
      }

      const conflict = conflictByPersonnel.get(p.id)
      if (conflict) {
        return {
          personnelId: p.id,
          available: false,
          reason: 'Overlapping task',
          conflict: {
            reportTicketNumber: conflict.report.ticketNumber,
            reportTitle: conflict.report.title,
            startTime: conflict.startTime,
            endTime: conflict.endTime
          }
        }
      }

      return { personnelId: p.id, available: true }
    })

    return NextResponse.json({ results: JSON.parse(JSON.stringify(results)) })
  } catch (error) {
    console.error('[Personnel Availability API] GET error:', error)
    return NextResponse.json({ error: 'Failed to check availability' }, { status: 500 })
  }
}
