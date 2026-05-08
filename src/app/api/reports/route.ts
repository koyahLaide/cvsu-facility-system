import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { z } from 'zod'
import { Prisma } from '@prisma/client'

const createReportSchema = z.object({
  title: z.string().min(5),
  description: z.string().min(10),
  category: z.enum(['ELECTRICAL', 'PLUMBING', 'STRUCTURAL', 'CLEANING', 'LANDSCAPING', 'HVAC', 'SAFETY', 'OBSTRUCTION', 'FURNITURE', 'EQUIPMENT', 'OTHER']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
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

  // Find the highest sequence number for this month's tickets
  // This is more reliable than count() which can have race conditions
  const lastReport = await prisma.report.findFirst({
    where: {
      ticketNumber: {
        startsWith: prefix
      }
    },
    orderBy: {
      ticketNumber: 'desc'
    },
    select: {
      ticketNumber: true
    }
  })

  let nextSequence = 1
  if (lastReport?.ticketNumber) {
    // Extract the sequence number from the last ticket
    const lastSequence = parseInt(lastReport.ticketNumber.split('-')[3], 10)
    if (!isNaN(lastSequence)) {
      nextSequence = lastSequence + 1
    }
  }

  const sequence = String(nextSequence).padStart(4, '0')
  return `${prefix}${sequence}`
}

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10))
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '10', 10)))
    const search = searchParams.get('search') || ''
    const status = searchParams.get('status')
    const category = searchParams.get('category')
    const priority = searchParams.get('priority')
    const departmentId = searchParams.get('departmentId')
    const userId = searchParams.get('userId')

    const conditions: Record<string, unknown> = {}

    // Role-based access control — students see only their own, faculty see their dept
    if (session.user.role === 'STUDENT') {
      conditions.reporterId = session.user.id
    } else if (session.user.role === 'FACULTY') {
      conditions.departmentId = session.user.departmentId
    } else {
      // GSO_STAFF and ADMIN can filter by department or reporter
      if (departmentId) conditions.departmentId = departmentId
      if (userId) conditions.reporterId = userId
    }

    if (status) conditions.status = status
    if (category) conditions.category = category
    if (priority) conditions.priority = priority

    if (search) {
      conditions.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
        { ticketNumber: { contains: search, mode: 'insensitive' } }
      ]
    }

    const where = conditions as Prisma.ReportWhereInput

    const [total, reports] = await Promise.all([
      prisma.report.count({ where }),
      prisma.report.findMany({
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
          feedback: { select: { id: true, rating: true, responseTime: true, serviceQuality: true, comment: true, createdAt: true } },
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
          }
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit
      })
    ])

    return NextResponse.json({
      reports: JSON.parse(JSON.stringify(reports)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    })
  } catch (error) {
    console.error('[Reports API] Error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch reports', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  console.log('[Reports API POST] ====== START ======')
  console.log('[Reports API POST] Request received at:', new Date().toISOString())

  try {
    let session
    try {
      session = await getServerSession(authOptions)
      console.log('[Reports API POST] Session:', session ? JSON.stringify({
        id: session.user?.id,
        email: session.user?.email,
        role: session.user?.role
      }) : 'No session')
    } catch (sessionError) {
      console.error('[Reports API POST] Session error:', sessionError)
      return NextResponse.json({ 
        error: 'Session error', 
        details: sessionError instanceof Error ? sessionError.message : String(sessionError) 
      }, { status: 500 })
    }

    if (!session?.user) {
      console.log('[Reports API POST] No session user - returning 401')
      return NextResponse.json({ 
        error: 'Unauthorized', 
        details: 'Please log in again. No session found.' 
      }, { status: 401 })
    }

    if (!session.user.id) {
      console.log('[Reports API POST] No user ID in session - returning 401')
      return NextResponse.json({ 
        error: 'Unauthorized', 
        details: 'User ID not found in session' 
      }, { status: 401 })
    }

    let body
    try {
      body = await request.json()
      console.log('[Reports API POST] Request body:', JSON.stringify(body, null, 2))
    } catch (parseError) {
      console.error('[Reports API POST] Failed to parse body:', parseError)
      return NextResponse.json({ 
        error: 'Invalid request body', 
        details: parseError instanceof Error ? parseError.message : 'Could not parse JSON' 
      }, { status: 400 })
    }
    
    let validatedData
    try {
      validatedData = createReportSchema.parse(body)
      console.log('[Reports API POST] Validation passed:', JSON.stringify(validatedData, null, 2))
    } catch (validationError) {
      console.error('[Reports API POST] Validation error:', validationError)
      return NextResponse.json({ 
        error: 'Validation failed', 
        details: validationError instanceof Error ? validationError.message : 'Invalid data'
      }, { status: 400 })
    }

    // Generate ticket number and create report with retry logic
    console.log('[Reports API POST] Creating report in database...')
    
    let report = null
    let attempts = 0
    const maxAttempts = 5
    
    while (attempts < maxAttempts && !report) {
      attempts++
      try {
        const ticketNumber = await generateTicketNumber()
        console.log(`[Reports API POST] Attempt ${attempts}: Generated ticket:`, ticketNumber)
        
        report = await prisma.report.create({
          data: {
            ticketNumber,
            title: validatedData.title,
            description: validatedData.description,
            category: validatedData.category,
            priority: validatedData.priority || 'MEDIUM',
            departmentId: validatedData.departmentId,
            building: validatedData.building || null,
            room: validatedData.room || null,
            floor: validatedData.floor || null,
            specificLocation: validatedData.specificLocation || null,
            isAnonymous: validatedData.isAnonymous || false,
            reporterName: validatedData.isAnonymous ? 'Anonymous' : null,
            reporterContact: validatedData.reporterContact || null,
            reporterId: session.user.id,
            statusHistory: {
              create: {
                status: 'SUBMITTED',
                notes: 'Report submitted',
                changedById: session.user.id
              }
            }
          },
          include: {
            department: true,
            statusHistory: true
          }
        })
      } catch (createError: unknown) {
        // Check if it's a unique constraint error on ticketNumber
        const errorMessage = createError instanceof Error ? createError.message : ''
        if (errorMessage.includes('Unique constraint failed') && errorMessage.includes('ticketNumber')) {
          console.warn(`[Reports API POST] Ticket number collision on attempt ${attempts}, retrying...`)
          if (attempts >= maxAttempts) {
            throw new Error('Failed to generate unique ticket number after multiple attempts')
          }
          // Wait a bit before retrying to avoid race condition
          await new Promise(resolve => setTimeout(resolve, 100))
        } else {
          // Re-throw other errors
          throw createError
        }
      }
    }

    if (!report) {
      throw new Error('Failed to create report after multiple attempts')
    }

    console.log('[Reports API POST] Report created successfully:', report.id)
    console.log('[Reports API POST] ====== END SUCCESS ======')

    // Notify department faculty and all GSO_STAFF of the new report
    try {
      const [facultyUsers, gsoUsers] = await Promise.all([
        prisma.user.findMany({
          where: { departmentId: validatedData.departmentId, role: 'FACULTY' },
          select: { id: true }
        }),
        prisma.user.findMany({
          where: { role: 'GSO_STAFF' },
          select: { id: true }
        })
      ])

      const recipients = [...facultyUsers, ...gsoUsers]

      if (recipients.length > 0) {
        await prisma.notification.createMany({
          data: recipients.map((user) => ({
            title: 'New Report Submitted',
            message: `New report "${validatedData.title}" has been submitted.`,
            type: 'NEW_REPORT',
            userId: user.id,
            reportId: report.id
          }))
        })
      }
    } catch (notifError) {
      console.error('[Reports API POST] Error creating notifications:', notifError)
    }

    // Return the report with ticket number
    return NextResponse.json({ 
      ...report,
      ticketNumber: report.ticketNumber 
    }, { status: 201 })
  } catch (error) {
    const errMessage = error instanceof Error ? error.message : 'Unknown error'
    const errType = error instanceof Error ? error.constructor.name : 'Unknown'
    console.error('[Reports API POST] Error:', errType, errMessage)

    return NextResponse.json(
      {
        error: 'Failed to create report',
        details: errMessage,
        type: errType,
        stack: process.env.NODE_ENV === 'development' && error instanceof Error ? error.stack : undefined
      },
      { status: 500 }
    )
  }
}
