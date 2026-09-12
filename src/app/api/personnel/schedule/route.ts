import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isGSOOrAdmin } from '@/lib/permissions'

function startOfDay(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isGSOOrAdmin(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const weekStartParam = searchParams.get('weekStart')

    const rangeStart = weekStartParam ? startOfDay(new Date(weekStartParam)) : startOfDay(new Date())
    if (isNaN(rangeStart.getTime())) {
      return NextResponse.json({ error: 'Invalid weekStart' }, { status: 400 })
    }
    const rangeEnd = new Date(rangeStart)
    rangeEnd.setDate(rangeEnd.getDate() + 7)

    const personnel = await prisma.personnel.findMany({
      where: { status: { not: 'INACTIVE' } },
      orderBy: { fullName: 'asc' },
      include: {
        taskSchedules: {
          where: {
            status: { in: ['SCHEDULED', 'IN_PROGRESS', 'COMPLETED'] },
            startTime: { lt: rangeEnd },
            endTime: { gt: rangeStart }
          },
          include: {
            report: { select: { id: true, ticketNumber: true, title: true } }
          },
          orderBy: { startTime: 'asc' }
        }
      }
    })

    return NextResponse.json({
      weekStart: rangeStart.toISOString(),
      weekEnd: rangeEnd.toISOString(),
      personnel: JSON.parse(JSON.stringify(personnel))
    })
  } catch (error) {
    console.error('[Personnel Schedule API] GET error:', error)
    return NextResponse.json({ error: 'Failed to fetch schedule' }, { status: 500 })
  }
}
