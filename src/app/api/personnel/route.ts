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

    // The roster only paginates when the caller asks for a page. The assign
    // dialogs request `?status=ACTIVE` and need every active worker in one
    // response, so leaving `page` out still returns the whole list.
    const pageParam = searchParams.get('page')
    const paginate = pageParam !== null
    const requestedPage = Math.max(1, Number.parseInt(pageParam ?? '1', 10) || 1)
    const requestedLimit = Number.parseInt(searchParams.get('limit') ?? '10', 10)
    const limit = Math.min(
      100,
      Math.max(1, Number.isFinite(requestedLimit) ? requestedLimit : 10)
    )

    const where: Prisma.PersonnelWhereInput = {}
    if (status) where.status = status as PersonnelStatus
    if (specialization) where.specialization = specialization as Specialization
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: 'insensitive' } },
        { employeeId: { contains: search, mode: 'insensitive' } }
      ]
    }

    // Workers created in the same second would otherwise drift between pages,
    // so the id breaks the tie.
    const orderBy: Prisma.PersonnelOrderByWithRelationInput[] = [
      { createdAt: 'desc' },
      { id: 'desc' }
    ]

    const now = new Date()

    // A task is live while its slot is open (a started one counts from the
    // moment Start is pressed) and missed once the slot closes uncompleted.
    const liveTask: Prisma.TaskScheduleWhereInput = {
      OR: [
        { status: 'IN_PROGRESS', endTime: { gte: now } },
        { status: 'SCHEDULED', startTime: { lte: now }, endTime: { gte: now } }
      ]
    }
    const missedTask: Prisma.TaskScheduleWhereInput = {
      status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
      endTime: { lt: now }
    }
    const busyTask: Prisma.TaskScheduleWhereInput = { OR: [liveTask, missedTask] }

    // The cards describe the whole filtered roster, so they are counts over the
    // same `where` and no worker rows are loaded to produce them.
    const [total, onLeave, onTask, availableNow] = await Promise.all([
      prisma.personnel.count({ where }),
      prisma.personnel.count({ where: { AND: [where, { status: 'ON_LEAVE' }] } }),
      prisma.personnel.count({
        where: { AND: [where, { status: 'ACTIVE' }, { taskSchedules: { some: liveTask } }] }
      }),
      prisma.personnel.count({
        where: { AND: [where, { status: 'ACTIVE' }, { taskSchedules: { none: busyTask } }] }
      })
    ])

    const page = paginate
      ? Math.min(requestedPage, Math.max(1, Math.ceil(total / limit)))
      : 1

    const personnel = await prisma.personnel.findMany({
      where,
      orderBy,
      skip: paginate ? (page - 1) * limit : undefined,
      take: paginate ? limit : undefined
    })

    // Only the workers on this page get their tasks, in three queries total.
    const personnelIds = personnel.map((p) => p.id)
    const taskInclude: Prisma.TaskScheduleInclude = {
      report: { select: { id: true, ticketNumber: true, title: true } }
    }
    const [currentTasks, overdueTasks, upcomingTasks] = personnelIds.length === 0
      ? [[], [], []]
      : await Promise.all([
          prisma.taskSchedule.findMany({
            where: { personnelId: { in: personnelIds }, ...liveTask },
            include: taskInclude,
            orderBy: { startTime: 'asc' }
          }),
          prisma.taskSchedule.findMany({
            where: { personnelId: { in: personnelIds }, ...missedTask },
            include: taskInclude,
            orderBy: { endTime: 'desc' }
          }),
          prisma.taskSchedule.findMany({
            where: {
              personnelId: { in: personnelIds },
              status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
              startTime: { gt: now }
            },
            include: taskInclude,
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

    const summary = { total, availableNow, onTask, onLeave }

    return NextResponse.json({
      personnel: JSON.parse(JSON.stringify(enriched)),
      summary,
      pagination: {
        page,
        limit: paginate ? limit : total,
        total,
        totalPages: paginate ? Math.max(1, Math.ceil(total / limit)) : 1
      }
    })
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
