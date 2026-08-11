import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { Specialization, Prisma } from '@prisma/client'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'GSO_STAFF')) {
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

    const results = await Promise.all(
      personnelList.map(async (p) => {
        if (p.status !== 'ACTIVE') {
          return { personnelId: p.id, available: false, reason: 'Personnel is not active' }
        }

        const conflict = await prisma.taskSchedule.findFirst({
          where: {
            personnelId: p.id,
            status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
            startTime: { lt: endTime },
            endTime: { gt: startTime }
          },
          include: { report: { select: { ticketNumber: true, title: true } } }
        })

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
    )

    return NextResponse.json({ results: JSON.parse(JSON.stringify(results)) })
  } catch (error) {
    console.error('[Personnel Availability API] GET error:', error)
    return NextResponse.json({ error: 'Failed to check availability' }, { status: 500 })
  }
}
