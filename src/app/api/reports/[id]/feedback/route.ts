import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { z } from 'zod'

const feedbackSchema = z.object({
  rating: z.number().min(1).max(5),
  responseTime: z.number().min(1).max(5),
  serviceQuality: z.number().min(1).max(5),
  comment: z.string().optional()
})

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const validatedData = feedbackSchema.parse(body)

    // Check if report exists and belongs to user
    const report = await prisma.report.findUnique({
      where: { id },
      include: { feedback: true }
    })

    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 })
    }

    // Only the reporter can submit feedback
    if (report.reporterId !== session.user.id) {
      return NextResponse.json({ error: 'Not authorized to submit feedback for this report' }, { status: 403 })
    }

    // Feedback rates GSO's handling of the job, so it only makes sense once
    // the work is done — the UI already gates on this, the API must too.
    if (report.status !== 'RESOLVED' && report.status !== 'CLOSED') {
      return NextResponse.json(
        { error: 'Feedback can only be submitted after the report has been resolved' },
        { status: 400 }
      )
    }

    // Check if feedback already exists
    if (report.feedback) {
      return NextResponse.json({ error: 'Feedback already submitted' }, { status: 400 })
    }

    // Create feedback
    const feedback = await prisma.feedback.create({
      data: {
        rating: validatedData.rating,
        responseTime: validatedData.responseTime,
        serviceQuality: validatedData.serviceQuality,
        comment: validatedData.comment,
        reportId: id,
        userId: session.user.id
      }
    })

    return NextResponse.json(feedback, { status: 201 })
  } catch (error) {
    console.error('Error creating feedback:', error)
    return NextResponse.json(
      { error: 'Failed to create feedback' },
      { status: 500 }
    )
  }
}