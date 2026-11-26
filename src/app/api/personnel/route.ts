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

    // Two task windows define the stat cards. As plain Prisma filters they can
    // drive both the aggregate counts and the page's own task queries.
    const onTaskWindow: Prisma.TaskScheduleWhereInput = {
      // "On Task" = working right now, by two rules:
      // - IN_PROGRESS (someone pressed Start): on task immediately, even before
      //   the scheduled slot opens, because starting work IS the signal and
      //   waiting for the clock would contradict the button.
      // - SCHEDULED: only while its time window is actually open.
      // A started task whose window has fully passed is excluded here on
      // purpose. It lands in the overdue bucket instead, so an IN_PROGRESS task
      // nobody completes cannot show "On Task" forever.
      OR: [
        { status: 'IN_PROGRESS', endTime: { gte: now } },
        { status: 'SCHEDULED', startTime: { lte: now }, endTime: { gte: now } }
      ]
    }

    // Missed tasks: still SCHEDULED/IN_PROGRESS but their window has already
    // closed. The assign dialog's default slot is today 08:00-10:00, so
    // assigning after 10am produces exactly this "assigned but no task shows"
    // state without this bucket.
    const overdueWindow: Prisma.TaskScheduleWhereInput = {
      status: { in: ['SCHEDULED', 'IN_PROGRESS'] },
      endTime: { lt: now }
    }

    // The stat cards report the whole filtered roster, so they are aggregate
    // counts over the same filters: four queries, and no worker rows loaded.
    const [total, onLeave, onTask, availableNow] = await Promise.all([
      prisma.personnel.count({ where }),
      prisma.personnel.count({ where: { AND: [where, { status: 'ON_LEAVE' }] } }),
      prisma.personnel.count({
        where: {
          AND: [where, { status: 'ACTIVE' }, { taskSchedules: { some: onTaskWindow } }]
        }
      }),
      prisma.personnel.count({
        where: {
          AND: [
            where,
            { status: 'ACTIVE' },
            { taskSchedules: { none: onTaskWindow } },
            { taskSchedules: { none: overdueWindow } }
          ]
        }
      })
    ])

    const page = paginate
      ? Math.min(requestedPage, Math.max(1, Math.ceil(total / limit)))
      : 1
    const skip = paginate ? (page - 1) * limit : undefined
    const take = paginate ? limit : undefined

    const personnel = await prisma.personnel.findMany({
      where,
      include: {
        _count: {
          select: {
            assignments: { where: { status: { in: ['SCHEDULED', 'IN_PROGRESS'] } } }
          }
        }
      },
      orderBy,
      skip,
      take
    })

    const personnelIds = personnel.map((p) => p.id)

    // Tasks are fetched for the rows on this page only: 3 queries total instead
    // of 2 per worker, and nothing at all for workers who are not shown.
    const [currentTasks, overdueTasks, upcomingTasks] = personnelIds.length === 0
      ? [[], [], []]
      : await Promise.all([
          prisma.taskSchedule.findMany({
            where: { personnelId: { in: personnelIds }, ...onTaskWindow },
            include: { report: { select: { id: true, ticketNumber: true, title: true } } },
            orderBy: { startTime: 'asc' }
          }),
          prisma.taskSchedule.findMany({
            where: { personnelId: { in: personnelIds }, ...overdueWindow },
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
