import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { z } from 'zod'
import { Specialization, PersonnelStatus, Prisma } from '@prisma/client'

const createPersonnelSchema = z.object({
  employeeId: z.string().min(1),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  specialization: z.nativeEnum(Specialization).default('GENERAL'),
  status: z.nativeEnum(PersonnelStatus).default('ACTIVE'),
  phone: z.string().optional(),
  email: z.union([z.string().email(), z.literal('')]).optional(),
  position: z.string().optional(),
  hireDate: z.string().optional()
})

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || (session.user.role !== 'ADMIN' && session.user.role !== 'GSO_STAFF')) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const status = searchParams.get('status')
    const specialization = searchParams.get('specialization')
    const search = searchParams.get('search')

    const where: Prisma.PersonnelWhereInput = {}
    if (status) where.status = status as PersonnelStatus
    if (specialization) where.specialization = specialization as Specialization
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { employeeId: { contains: search, mode: 'insensitive' } }
      ]
    }

    const personnel = await prisma.personnel.findMany({
      where,
      include: {
        _count: {
          select: {
            assignments: { where: { status: { in: ['SCHEDULED', 'IN_PROGRESS'] } } }
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    })

    const now = new Date()

    const enriched = await Promise.all(
      personnel.map(async (p) => {
        const [currentTask, upcomingTask] = await Promise.all([
          prisma.taskSchedule.findFirst({
            where: {
              personnelId: p.id,
              OR: [
                { status: 'IN_PROGRESS' },
                { status: 'SCHEDULED', startTime: { lte: now }, endTime: { gte: now } }
              ]
            },
            include: { report: { select: { id: true, ticketNumber: true, title: true } } }
          }),
          prisma.taskSchedule.findFirst({
            where: {
              personnelId: p.id,
              startTime: { gt: now },
              status: { in: ['SCHEDULED', 'IN_PROGRESS'] }
            },
            orderBy: { startTime: 'asc' },
            include: { report: { select: { id: true, ticketNumber: true, title: true } } }
          })
        ])

        return {
          ...p,
          currentTask,
          upcomingTask,
          isAvailable: p.status === 'ACTIVE' && !currentTask
        }
      })
    )

    return NextResponse.json({ personnel: JSON.parse(JSON.stringify(enriched)) })
  } catch (error) {
    console.error('[Personnel API] GET error:', error)
    return NextResponse.json({ error: 'Failed to fetch personnel' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || session.user.role !== 'ADMIN') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const data = createPersonnelSchema.parse(body)

    const existing = await prisma.personnel.findUnique({ where: { employeeId: data.employeeId } })
    if (existing) {
      return NextResponse.json({ error: 'Employee ID already in use' }, { status: 400 })
    }

    const fullName = `${data.firstName} ${data.lastName}`

    const personnel = await prisma.personnel.create({
      data: {
        employeeId: data.employeeId,
        firstName: data.firstName,
        lastName: data.lastName,
        fullName,
        specialization: data.specialization,
        status: data.status,
        phone: data.phone || null,
        email: data.email || null,
        position: data.position || null,
        hireDate: data.hireDate ? new Date(data.hireDate) : undefined
      }
    })

    return NextResponse.json(personnel, { status: 201 })
  } catch (error) {
    console.error('[Personnel API] POST error:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to create personnel' }, { status: 500 })
  }
}
