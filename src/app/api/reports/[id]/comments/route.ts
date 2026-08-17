import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const report = await prisma.report.findUnique({ where: { id } })
    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 })
    }

    const canView =
      session.user.role === 'GSO_STAFF' ||
      session.user.role === 'ADMIN' ||
      (session.user.role === 'STUDENT' && report.reporterId === session.user.id) ||
      (session.user.role === 'FACULTY' && report.departmentId === session.user.departmentId)

    if (!canView) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const comments = await prisma.comment.findMany({
      where: {
        reportId: id,
        // Hide internal comments from students
        ...(session.user.role === 'STUDENT' ? { isInternal: false } : {})
      },
      include: {
        author: {
          select: { id: true, name: true, role: true }
        }
      },
      orderBy: { createdAt: 'asc' }
    })

    return NextResponse.json(comments)
  } catch (error) {
    console.error('Error fetching comments:', error)
    return NextResponse.json(
      { error: 'Failed to fetch comments' },
      { status: 500 }
    )
  }
}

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
    const { content, isInternal } = body

    if (!content || content.trim().length === 0) {
      return NextResponse.json({ error: 'Content required' }, { status: 400 })
    }

    // Check if report exists
    const report = await prisma.report.findUnique({
      where: { id }
    })

    if (!report) {
      return NextResponse.json({ error: 'Report not found' }, { status: 404 })
    }

    // Only staff can add internal comments
    const canAddInternal =
      session.user.role === 'FACULTY' ||
      session.user.role === 'GSO_STAFF' ||
      session.user.role === 'ADMIN'

    const comment = await prisma.comment.create({
      data: {
        content,
        isInternal: canAddInternal ? isInternal || false : false,
        reportId: id,
        authorId: session.user.id
      },
      include: {
        author: {
          select: { id: true, name: true, role: true }
        }
      }
    })

    // Notify reporter if not internal and not anonymous
    if (!isInternal && report.reporterId) {
      await prisma.notification.create({
        data: {
          title: 'New Comment on Your Report',
          message: `A new comment was added to your report "${report.title}".`,
          type: 'COMMENT',
          userId: report.reporterId,
          reportId: id
        }
      })
    }

    return NextResponse.json(comment, { status: 201 })
  } catch (error) {
    console.error('Error creating comment:', error)
    return NextResponse.json(
      { error: 'Failed to create comment' },
      { status: 500 }
    )
  }
}
