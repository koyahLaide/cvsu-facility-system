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
    const asCsv = searchParams.get('format') === 'csv'
    // The on-screen panel wants the newest page; an export should carry the
    // whole trail, so it gets its own (larger, still bounded) ceiling.
    const limit = asCsv
      ? Math.min(Number(searchParams.get('limit')) || 5000, 5000)
      : Math.min(Number(searchParams.get('limit')) || 100, 200)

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

    if (asCsv) {
      const escapeCell = (value: unknown) => {
        let text = value == null ? '' : String(value)
        // Spreadsheet software evaluates a leading =, +, - or @ as a formula;
        // a leading apostrophe keeps exported text inert.
        if (/^[=+\-@\t]/.test(text)) text = `'${text}`
        return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
      }

      const header = ['Timestamp', 'Action', 'Actor', 'Email', 'Role', 'Ticket', 'Details']
      const rows = enriched.map((log) =>
        [
          log.createdAt.toISOString(),
          log.action,
          log.user?.name ?? 'Unknown user',
          log.user?.email ?? '',
          log.user?.role ?? '',
          log.reportTicket ?? '',
          log.details ?? ''
        ]
          .map(escapeCell)
          .join(',')
      )

      // BOM so Excel opens the UTF-8 file with the right encoding.
      const csv = `\uFEFF${[header.join(','), ...rows].join('\r\n')}\r\n`

      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="audit-log-${new Date()
            .toISOString()
            .slice(0, 10)}.csv"`
        }
      })
    }

    return NextResponse.json(enriched)
  } catch (error) {
    console.error('[Audit Log API] GET error:', error)
    return NextResponse.json({ error: 'Failed to fetch audit log' }, { status: 500 })
  }
}
