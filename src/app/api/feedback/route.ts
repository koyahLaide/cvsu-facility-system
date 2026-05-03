import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { z } from 'zod'

const feedbackSchema = z.object({
  reportId: z.string(),
  rating: z.number().int().min(1).max(5),
  responseTime: z.number().int().min(1).max(5),
  serviceQuality: z.number().int().min(1).max(5),
  comment: z.string().optional()
})

// Create feedback
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user?.id) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const validatedData = feedbackSchema.parse(body)

    // Check if report exists and is resolved
    const report = await prisma.report.findUnique({
      where: { id: validatedData.reportId }
    })

    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 })
    }

    if (report.status !== 'RESOLVED') {
      return NextResponse.json({ 
        error: 'Feedback can only be submitted for resolved reports' 
      }, { status: 400 })
    }

    // Check if feedback already exists
    const existingFeedback = await prisma.feedback.findUnique({
      where: { reportId: validatedData.reportId }
    })

    if (existingFeedback) {
      return NextResponse.json({ 
        error: 'Feedback already submitted for this report' 
      }, { status: 400 })
    }

    // Verify the user is the reporter (unless anonymous)
    if (report.reporterId && report.reporterId !== session.user.id) {
      return NextResponse.json({ 
        error: 'Only the original reporter can submit feedback' 
      }, { status: 403 })
    }

    // Create feedback
    const feedback = await prisma.feedback.create({
      data: {
        rating: validatedData.rating,
        responseTime: validatedData.responseTime,
        serviceQuality: validatedData.serviceQuality,
        comment: validatedData.comment,
        reportId: validatedData.reportId,
        userId: session.user.id
      },
      include: {
        report: {
          select: {
            ticketNumber: true,
            title: true
          }
        }
      }
    })

    return NextResponse.json({
      message: 'Feedback submitted successfully',
      feedback
    })

  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0].message },
        { status: 400 }
      )
    }
    console.error('Feedback error:', error)
    return NextResponse.json(
      { error: 'Failed to submit feedback' },
      { status: 500 }
    )
  }
}

// Get feedback for a report
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const reportId = searchParams.get('reportId')

    if (!reportId) {
      return NextResponse.json({ error: 'Report ID is required' }, { status: 400 })
    }

    const feedback = await prisma.feedback.findUnique({
      where: { reportId },
      include: {
        user: {
          select: {
            name: true
          }
        }
      }
    })

    return NextResponse.json({ feedback })

  } catch (error) {
    console.error('Get feedback error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch feedback' },
      { status: 500 }
    )
  }
}
