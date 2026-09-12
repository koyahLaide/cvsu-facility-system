import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isAdmin(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const limit = Math.min(Number(searchParams.get('limit')) || 100, 200)

    const logs = await prisma.auditLog.findMany({
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true, role: true } }
      }
    })

    // reportId has no schema relation (it's a loose reference), so resolve
    // ticket numbers for display in a single follow-up query.
    const reportIds = [...new Set(logs.map((l) => l.reportId).filter((id): id is string => !!id))]
    const reports = reportIds.length
      ? await prisma.report.findMany({ where: { id: { in: reportIds } }, select: { id: true, ticketNumber: true } })
      : []
    const ticketByReportId = new Map(reports.map((r) => [r.id, r.ticketNumber]))

    const enriched = logs.map((log) => ({
      ...log,
      reportTicket: log.reportId ? ticketByReportId.get(log.reportId) ?? null : null
    }))

    return NextResponse.json(enriched)
  } catch (error) {
    console.error('[Audit Log API] GET error:', error)
    return NextResponse.json({ error: 'Failed to fetch audit log' }, { status: 500 })
  }
}
