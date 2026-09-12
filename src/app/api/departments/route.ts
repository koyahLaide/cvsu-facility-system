import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { logAudit } from '@/lib/audit'

export async function GET() {
  try {
    console.log('[Departments API] Fetching departments...')
    const departments = await prisma.department.findMany({
      orderBy: { name: 'asc' }
    })
    console.log('[Departments API] Found departments:', departments.length)
    return NextResponse.json(departments)
  } catch (error) {
    console.error('[Departments API] Error:', error)
    return NextResponse.json(
      { error: 'Failed to fetch departments', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isAdmin(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { name, code, description, location } = body

    // Validate required fields
    if (!name || !code) {
      return NextResponse.json(
        { error: 'Name and code are required' },
        { status: 400 }
      )
    }

    // Check if department with same name or code already exists
    const existing = await prisma.department.findFirst({
      where: {
        OR: [
          { name: name },
          { code: code }
        ]
      }
    })

    if (existing) {
      return NextResponse.json(
        { error: 'Department with this name or code already exists' },
        { status: 400 }
      )
    }

    // Create the department
    const department = await prisma.department.create({
      data: {
        name,
        code: code.toUpperCase(),
        description: description || null,
        location: location || null
      }
    })

    await logAudit({
      userId: session.user.id,
      action: 'DEPARTMENT_CREATED',
      details: `Created department ${department.name} (${department.code})`
    })

    return NextResponse.json(department)
  } catch (error) {
    console.error('Error creating department:', error)
    return NextResponse.json(
      { error: 'Failed to create department' },
      { status: 500 }
    )
  }
}
