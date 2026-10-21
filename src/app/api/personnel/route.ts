import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin, isGSOOrAdmin } from '@/lib/permissions'
import { logAudit } from '@/lib/audit'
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
    if (!session?.user || !isGSOOrAdmin(session.user.role)) {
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
    const personnelIds = personnel.map((p) => p.id)

    // Fetch current/upcoming tasks for every worker in 2 queries total instead
    // of 2 per worker — the previous N+1 pattern (1 + 2*N Prisma calls, all
    // racing for this project's single pooled DB connection) timed out and
    // 500'd once there were enough personnel rows to matter.
    const [currentTasks, overdueTasks, upcomingTasks] = personnelIds.length === 0
      ? [[], [], []]
      : await Promise.all([
          prisma.taskSchedule.findMany({
            where: {
              personnelId: { in: personnelIds },
              // "On Task" = working right now, by two rules:
              // - IN_PROGRESS (someone pressed Start): on task immediately,
              //   even before the scheduled slot opens — starting work IS the
              //   signal, so waiting for the clock would contradict the button.
              // - SCHEDULED: only while its time window is actually open.
              // A started task whose window has fully passed is excluded here
              // on purpose — it lands in the overdue bucket instead, so an
              // IN_PROGRESS task nobody completes can't show "On Task" forever
              // (the bug this bucketing replaced).
              OR: [
                { status: 'IN_PROGRESS', endTime: { gte: now } },
                { status: 'SCHEDULED', startTime: { lte: now }, endTime: { gte: now } }
              ]
            },
            include: { report: { select: { id: true, ticketNumber: true, title: true } } },
            orderBy: { startTime: 'asc' }
          }),
          // Missed tasks: still SCHEDULED/IN_PROGRESS but their window has
              // already closed. Without this bucket they were invisible in the
              // list ("—") while the schedule tab showed them — the assign
              // dialog's default slot is today 08:00–10:00, so assigning after
              // 10am produced exactly this "assigned but no task shows" state.
          prisma.taskSchedule.findMany({
            where: {
              personnelId: { in: personnelIds },
              status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
              endTime: { lt: now }
            },
            include: { report: { select: { id: true, ticketNumber: true, title: true } } },
            orderBy: { endTime: 'desc' }
          }),
          prisma.taskSchedule.findMany({
            where: {
              personnelId: { in: personnelIds },
              startTime: { gt: now },
              status: { in: ['SCHEDULED', 'IN_PROGRESS'] }
            },
            include: { report: { select: { id: true, ticketNumber: true, title: true } } },
            orderBy: { startTime: 'asc' }
          })
        ])

    const currentTaskByPersonnel = new Map<string, (typeof currentTasks)[number]>()
    for (const task of currentTasks) {
      if (!currentTaskByPersonnel.has(task.personnelId)) currentTaskByPersonnel.set(task.personnelId, task)
    }
    const overdueTaskByPersonnel = new Map<string, (typeof overdueTasks)[number]>()
    for (const task of overdueTasks) {
      if (!overdueTaskByPersonnel.has(task.personnelId)) overdueTaskByPersonnel.set(task.personnelId, task)
    }
    const upcomingTaskByPersonnel = new Map<string, (typeof upcomingTasks)[number]>()
    for (const task of upcomingTasks) {
      if (!upcomingTaskByPersonnel.has(task.personnelId)) upcomingTaskByPersonnel.set(task.personnelId, task)
    }

    const enriched = personnel.map((p) => {
      const currentTask = currentTaskByPersonnel.get(p.id) ?? null
      return {
        ...p,
        currentTask,
        overdueTask: overdueTaskByPersonnel.get(p.id) ?? null,
        upcomingTask: upcomingTaskByPersonnel.get(p.id) ?? null,
        isAvailable: p.status === 'ACTIVE' && !currentTask
      }
    })

    return NextResponse.json({ personnel: JSON.parse(JSON.stringify(enriched)) })
  } catch (error) {
    console.error('[Personnel API] GET error:', error)
    return NextResponse.json({ error: 'Failed to fetch personnel' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isAdmin(session.user.role)) {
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

    await logAudit({
      userId: session.user.id,
      action: 'PERSONNEL_CREATED',
      details: `Added personnel ${fullName} (${data.employeeId})`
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
