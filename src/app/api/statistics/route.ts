import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function GET() {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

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

    // Average resolution time (for resolved reports)
    const resolvedReports = await prisma.report.findMany({
      where: {
        status: 'RESOLVED',
        resolvedAt: { not: null }
      },
      select: {
        createdAt: true,
        resolvedAt: true
      }
    })

    let avgResolutionTime = 0
    if (resolvedReports.length > 0) {
      const totalHours = resolvedReports.reduce((acc, report) => {
        if (report.resolvedAt) {
          const hours =
            (report.resolvedAt.getTime() - report.createdAt.getTime()) /
            (1000 * 60 * 60)
          return acc + hours
        }
        return acc
      }, 0)
      avgResolutionTime = Math.round(totalHours / resolvedReports.length)
    }

    // --- Time-series data for the Analytics Dashboard charts (GSO/Admin only) ---
    // Aggregated in JS from one bounded findMany rather than per-bucket raw SQL,
    // since report volume is modest and this keeps it portable across DBs.
    let dailyVolume: { date: string; count: number }[] = []
    let monthlyVolume: { month: string; count: number; resolved: number }[] = []
    let biMonthlyVolume: { period: string; count: number; resolved: number }[] = []

    if (session.user.role === 'GSO_STAFF' || session.user.role === 'ADMIN') {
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
      dailyVolume = Array.from(dailyMap.entries()).map(([date, count]) => ({ date, count }))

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

      monthlyVolume = monthBuckets.slice(-6).map((b) => ({ month: b.label, count: b.count, resolved: b.resolved }))

      for (let i = 0; i < monthBuckets.length; i += 2) {
        const [a, b] = [monthBuckets[i], monthBuckets[i + 1]]
        biMonthlyVolume.push({
          period: `${a.label.split(' ')[0]}–${b.label}`,
          count: a.count + b.count,
          resolved: a.resolved + b.resolved
        })
      }
    }

    // Reports for faculty's department
    let departmentReports = 0
    if (session.user.role === 'FACULTY' && session.user.departmentId) {
      departmentReports = await prisma.report.count({
        where: { departmentId: session.user.departmentId }
      })
    }

    // User's reports count (for students)
    let userReports = 0
    if (session.user.role === 'STUDENT') {
      userReports = await prisma.report.count({
        where: { reporterId: session.user.id }
      })
    }

    // Students and faculty only see their own scoped counts, not org-wide stats
    if (session.user.role === 'STUDENT') {
      return NextResponse.json({ userReports })
    }
    if (session.user.role === 'FACULTY') {
      return NextResponse.json({ departmentReports })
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
      departmentReports,
      userReports,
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
