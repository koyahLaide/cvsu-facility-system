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
      userReports
    })
  } catch (error) {
    console.error('Error fetching statistics:', error)
    return NextResponse.json(
      { error: 'Failed to fetch statistics' },
      { status: 500 }
    )
  }
}
