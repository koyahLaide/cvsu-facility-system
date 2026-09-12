import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin, isGSOStaff, isGSOOrAdmin } from '@/lib/permissions'
import { logAudit } from '@/lib/audit'
import { z } from 'zod'
import { Specialization, PersonnelStatus } from '@prisma/client'

const updatePersonnelSchema = z.object({
  employeeId: z.string().min(1).optional(),
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  specialization: z.nativeEnum(Specialization).optional(),
  status: z.nativeEnum(PersonnelStatus).optional(),
  phone: z.string().optional(),
  email: z.union([z.string().email(), z.literal('')]).optional(),
  position: z.string().optional(),
  hireDate: z.string().optional()
})

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isGSOOrAdmin(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const personnel = await prisma.personnel.findUnique({
      where: { id },
      include: {
        assignments: {
          include: {
            report: {
              select: { id: true, ticketNumber: true, title: true, status: true, category: true, priority: true, department: true }
            }
          },
          orderBy: { createdAt: 'desc' }
        },
        taskSchedules: {
          include: {
            report: { select: { id: true, ticketNumber: true, title: true } }
          },
          orderBy: { startTime: 'desc' }
        }
      }
    })

    if (!personnel) {
      return NextResponse.json({ error: 'Personnel not found' }, { status: 404 })
    }

    const [totalAssignments, completedTasks, activeTasks] = await Promise.all([
      prisma.personnelAssignment.count({ where: { personnelId: id } }),
      prisma.personnelAssignment.count({ where: { personnelId: id, status: 'COMPLETED' } }),
      prisma.personnelAssignment.count({ where: { personnelId: id, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } } })
    ])

    return NextResponse.json({
      ...JSON.parse(JSON.stringify(personnel)),
      stats: { totalAssignments, completedTasks, activeTasks }
    })
  } catch (error) {
    console.error('[Personnel API] GET by id error:', error)
    return NextResponse.json({ error: 'Failed to fetch personnel' }, { status: 500 })
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    const role = session?.user?.role
    if (!session?.user || !isGSOOrAdmin(role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params
    const body = await request.json()
    const data = updatePersonnelSchema.parse(body)

    if (isGSOStaff(role) && Object.keys(data).some((key) => key !== 'status')) {
      return NextResponse.json({ error: 'GSO staff can only update personnel status' }, { status: 403 })
    }

    const current = await prisma.personnel.findUnique({ where: { id } })
    if (!current) {
      return NextResponse.json({ error: 'Personnel not found' }, { status: 404 })
    }

    if (data.employeeId && data.employeeId !== current.employeeId) {
      const existing = await prisma.personnel.findUnique({ where: { employeeId: data.employeeId } })
      if (existing) {
        return NextResponse.json({ error: 'Employee ID already in use' }, { status: 400 })
      }
    }

    const updateData: Record<string, unknown> = { ...data }
    delete updateData.hireDate

    if (data.firstName || data.lastName) {
      const firstName = data.firstName || current.firstName
      const lastName = data.lastName || current.lastName
      updateData.fullName = `${firstName} ${lastName}`
    }

    if ('phone' in data) updateData.phone = data.phone || null
    if ('email' in data) updateData.email = data.email || null
    if ('position' in data) updateData.position = data.position || null
    if (data.hireDate) updateData.hireDate = new Date(data.hireDate)

    const personnel = await prisma.personnel.update({
      where: { id },
      data: updateData
    })

    await logAudit({
      userId: session.user.id,
      action: 'PERSONNEL_UPDATED',
      details: `Updated personnel ${current.fullName} (${current.employeeId})`
    })

    return NextResponse.json(personnel)
  } catch (error) {
    console.error('[Personnel API] PATCH error:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update personnel' }, { status: 500 })
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isAdmin(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { id } = await params

    const existing = await prisma.personnel.findUnique({ where: { id } })
    if (!existing) {
      return NextResponse.json({ error: 'Personnel not found' }, { status: 404 })
    }

    const activeCount = await prisma.personnelAssignment.count({
      where: { personnelId: id, status: { in: ['SCHEDULED', 'IN_PROGRESS'] } }
    })

    if (activeCount > 0) {
      return NextResponse.json(
        { error: 'Cannot delete personnel with active assignments' },
        { status: 400 }
      )
    }

    await prisma.personnel.delete({ where: { id } })

    await logAudit({
      userId: session.user.id,
      action: 'PERSONNEL_DELETED',
      details: `Removed personnel ${existing.fullName} (${existing.employeeId})`
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('[Personnel API] DELETE error:', error)
    return NextResponse.json({ error: 'Failed to delete personnel' }, { status: 500 })
  }
}
