import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isFaculty, isGSOOrAdmin, isStudent } from '@/lib/permissions'

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const role = session.user.role

    // Students and faculty get only their own scoped count — and return
    // before any org-wide query runs. Previously every role paid for the
    // full stats build (groupBys, trend fetch, all resolved reports loaded
    // into memory) and then threw it away on this early return.
    if (isStudent(role)) {
      const userReports = await prisma.report.count({
        where: { reporterId: session.user.id }
      })
      return NextResponse.json({ userReports })
    }
    if (isFaculty(role)) {
      const departmentReports = await prisma.report.count({
        where: { departmentId: session.user.departmentId ?? '' }
      })
      return NextResponse.json({ departmentReports })
    }
    if (!isGSOOrAdmin(role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // --- GSO / ADMIN: full analytics ---

    // Total reports
    const totalReports = await prisma.report.count()

    // Reports by status
    const reportsByStatus = await prisma.report.groupBy({
      by: ['status'],
      _count: true
    })

    // Reports by category
    const reportsByCategory = await prisma.report.groupBy({
      by: ['category'],
      _count: true
    })

    // Reports by department
    const reportsByDepartment = await prisma.report.groupBy({
      by: ['departmentId'],
      _count: true
    })

    // Get department names
    const departments = await prisma.department.findMany()
    const departmentMap = Object.fromEntries(
      departments.map((d) => [d.id, d.name])
    )

    // Recent reports (last 7 days)
    const lastWeek = new Date()
    lastWeek.setDate(lastWeek.getDate() - 7)
    const recentReports = await prisma.report.count({
      where: {
        createdAt: { gte: lastWeek }
      }
    })

    // Resolved this month
    const thisMonth = new Date()
    thisMonth.setDate(1)
    thisMonth.setHours(0, 0, 0, 0)
    const resolvedThisMonth = await prisma.report.count({
      where: {
        status: 'RESOLVED',
        resolvedAt: { gte: thisMonth }
      }
    })

    // Average resolution time — computed by Postgres (AVG of the
    // resolvedAt-createdAt interval) instead of loading every resolved
    // report into Node and reducing in JS.
    const avgRows = await prisma.$queryRaw<{ avg_hours: number | null }[]>`
      SELECT ROUND(AVG(EXTRACT(EPOCH FROM ("resolvedAt" - "createdAt")) / 3600))::int AS avg_hours
      FROM "Report"
      WHERE "status" = 'RESOLVED' AND "resolvedAt" IS NOT NULL
    `
    const avgResolutionTime = avgRows[0]?.avg_hours ?? 0

    // --- Time-series data for the Analytics Dashboard charts ---
    // Aggregated in JS from one bounded findMany rather than per-bucket raw
    // SQL, since report volume is modest and this keeps it portable.
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

    const twelveMonthsAgo = new Date()
    twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 11)
    twelveMonthsAgo.setDate(1)
    twelveMonthsAgo.setHours(0, 0, 0, 0)

    const trendReports = await prisma.report.findMany({
      where: { createdAt: { gte: twelveMonthsAgo } },
      select: { createdAt: true, status: true }
    })

    // Daily volume — last 30 days, zero-filled.
    const dailyMap = new Map<string, number>()
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 29)
    thirtyDaysAgo.setHours(0, 0, 0, 0)
    for (let i = 0; i < 30; i++) {
      const d = new Date(thirtyDaysAgo)
      d.setDate(d.getDate() + i)
      dailyMap.set(d.toISOString().slice(0, 10), 0)
    }
    for (const r of trendReports) {
      const key = r.createdAt.toISOString().slice(0, 10)
      if (dailyMap.has(key)) dailyMap.set(key, (dailyMap.get(key) ?? 0) + 1)
    }
    const dailyVolume = Array.from(dailyMap.entries()).map(([date, count]) => ({ date, count }))

    // 12 zero-filled monthly buckets, used both for the monthly chart
    // (last 6) and paired up into bi-monthly buckets (all 12 -> 6 pairs).
    const monthBuckets: { key: string; label: string; count: number; resolved: number }[] = []
    for (let i = 0; i < 12; i++) {
      const d = new Date(twelveMonthsAgo)
      d.setMonth(d.getMonth() + i)
      monthBuckets.push({
        key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
        label: `${monthNames[d.getMonth()]} ${d.getFullYear()}`,
        count: 0,
        resolved: 0
      })
    }
    const monthIndex = new Map(monthBuckets.map((b, i) => [b.key, i]))
    for (const r of trendReports) {
      const key = `${r.createdAt.getFullYear()}-${String(r.createdAt.getMonth() + 1).padStart(2, '0')}`
      const idx = monthIndex.get(key)
      if (idx === undefined) continue
      monthBuckets[idx].count += 1
      if (r.status === 'RESOLVED' || r.status === 'CLOSED') monthBuckets[idx].resolved += 1
    }

    const monthlyVolume = monthBuckets.slice(-6).map((b) => ({ month: b.label, count: b.count, resolved: b.resolved }))

    const biMonthlyVolume: { period: string; count: number; resolved: number }[] = []
    for (let i = 0; i < monthBuckets.length; i += 2) {
      const [a, b] = [monthBuckets[i], monthBuckets[i + 1]]
      biMonthlyVolume.push({
        period: `${a.label.split(' ')[0]}–${b.label}`,
        count: a.count + b.count,
        resolved: a.resolved + b.resolved
      })
    }

    return NextResponse.json({
      totalReports,
      reportsByStatus: Object.fromEntries(
        reportsByStatus.map((r) => [r.status, r._count])
      ),
      reportsByCategory: Object.fromEntries(
        reportsByCategory.map((r) => [r.category, r._count])
      ),
      reportsByDepartment: reportsByDepartment.map((r) => ({
        department: departmentMap[r.departmentId] || 'Unknown',
        count: r._count
      })),
      recentReports,
      resolvedThisMonth,
      avgResolutionTime,
      departmentReports: 0,
      userReports: 0,
      dailyVolume,
      monthlyVolume,
      biMonthlyVolume
    })
  } catch (error) {
    console.error('Error fetching statistics:', error)
    return NextResponse.json(
      { error: 'Failed to fetch statistics' },
      { status: 500 }
    )
  }
}
