import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { z } from 'zod'
import { Category, Priority } from '@prisma/client'

const createReportSchema = z.object({
  title: z.string().min(5),
  description: z.string().min(10),
  category: z.nativeEnum(Category),
  priority: z.nativeEnum(Priority).optional(),
  departmentId: z.string(),
  building: z.string().optional(),
  room: z.string().optional(),
  floor: z.string().optional(),
  specificLocation: z.string().optional(),
  isAnonymous: z.boolean().optional(),
  reporterContact: z.string().optional()
})

// Generate ticket number: CvSU-YYYY-MM-XXXX
async function generateTicketNumber(): Promise<string> {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const prefix = `CvSU-${year}-${month}-`

  const startOfMonth = new Date(year, now.getMonth(), 1)
  const endOfMonth = new Date(year, now.getMonth() + 1, 0)

  const count = await prisma.report.count({
    where: {
      createdAt: {
        gte: startOfMonth,
        lte: endOfMonth
      }
    }
  })

  const sequence = String(count + 1).padStart(4, '0')
  return `${prefix}${sequence}`
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const departmentId = searchParams.get('departmentId')

    const where: Record<string, unknown> = {}

    // STUDENT and FACULTY can only see their own reports
    // GSO_STAFF and ADMIN can see all reports
    if (session.user.role === 'STUDENT' || session.user.role === 'FACULTY') {
      where.reporterId = session.user.id
    }

    if (status) {
      where.status = status
    }
    if (departmentId && (session.user.role === 'GSO_STAFF' || session.user.role === 'ADMIN')) {
      where.departmentId = departmentId
    }

    const reports = await prisma.report.findMany({
      where,
      include: {
        department: true,
        reporter: {
          select: { id: true, name: true, email: true }
        },
        assignedTo: {
          select: { id: true, name: true }
        },
        images: true,
        statusHistory: {
          include: {
            changedBy: { select: { id: true, name: true, role: true } }
          },
          orderBy: { createdAt: 'desc' }
        },
        comments: {
          include: {
            author: { select: { id: true, name: true, role: true } }
          },
          orderBy: { createdAt: 'desc' }
        },
        feedback: true
      },
      orderBy: { createdAt: 'desc' }
    })

    return NextResponse.json(reports)
  } catch (error) {
    console.error('Error fetching reports:', error)
    return NextResponse.json(
      { error: 'Failed to fetch reports' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user || !session.user.id) {
      return NextResponse.json({ error: 'Unauthorized - Please log in again' }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = createReportSchema.parse(body)

    const ticketNumber = await generateTicketNumber()

    const report = await prisma.report.create({
      data: {
        ticketNumber,
        title: validatedData.title,
        description: validatedData.description,
        category: validatedData.category,
        priority: validatedData.priority || 'MEDIUM',
        departmentId: validatedData.departmentId,
        building: validatedData.building,
        room: validatedData.room,
        floor: validatedData.floor,
        specificLocation: validatedData.specificLocation,
        isAnonymous: validatedData.isAnonymous || false,
        reporterName: validatedData.isAnonymous ? 'Anonymous' : null,
        reporterContact: validatedData.reporterContact,
        reporterId: session.user.id,
        statusHistory: {
          create: {
            status: 'SUBMITTED',
            notes: 'Report submitted directly to GSO',
            changedById: session.user.id
          }
        }
      },
      include: {
        department: true,
        statusHistory: true
      }
    })

    // Notify GSO staff
    try {
      const gsoUsers = await prisma.user.findMany({
        where: { role: 'GSO_STAFF' },
        select: { id: true }
      })
      
      if (gsoUsers.length > 0) {
        await prisma.notification.createMany({
          data: gsoUsers.map((user) => ({
            title: 'New Report Submitted',
            message: `New report "${validatedData.title}" needs your review.`,
            type: 'NEW_REPORT',
            userId: user.id,
            reportId: report.id
          }))
        })
      }
    } catch (notifError) {
      console.error('Error creating notifications:', notifError)
    }

    return NextResponse.json(report, { status: 201 })
  } catch (error) {
    console.error('Error creating report:', error)
    return NextResponse.json(
      { error: 'Failed to create report', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}