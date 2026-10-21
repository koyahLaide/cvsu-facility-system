import { PrismaClient, UserRole, Category, Priority, ReportStatus, Specialization, TaskStatus } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

// ---------------------------------------------------------------------------
// Dummy data generation — realistic Reports/Personnel/StatusHistory/
// PersonnelAssignment/Comments/Feedback so the demo and Analytics Dashboard
// have real volume to show. Skipped automatically if reports already exist
// (see the guard in main()) so re-running the seed script is safe.
// ---------------------------------------------------------------------------

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min
}

function pick<T>(arr: readonly T[]): T {
  return arr[randInt(0, arr.length - 1)]
}

function weightedPick<T>(entries: [T, number][]): T {
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0)
  let r = Math.random() * total
  for (const [value, weight] of entries) {
    if (r < weight) return value
    r -= weight
  }
  return entries[entries.length - 1][0]
}

function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * 60 * 60 * 1000)
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000)
}

const CATEGORY_TO_SPECIALIZATION: Record<Category, Specialization> = {
  CARPENTRY: 'CARPENTRY',
  MASONRY: 'MASONRY',
  PLUMBING: 'PLUMBING',
  ELECTRICAL: 'ELECTRICAL',
  AUXILIARY: 'AUXILIARY'
}

const REPORT_TEMPLATES: Record<Category, { title: string; description: string }[]> = {
  CARPENTRY: [
    { title: 'Broken chairs in classroom', description: 'Several chairs have cracked legs and are unsafe to sit on.' },
    { title: 'Damaged classroom door', description: 'The door does not close properly; the hinge is loose.' },
    { title: 'Broken window frame', description: 'The wooden window frame is rotting and the window will not stay open.' },
    { title: 'Table missing a leg', description: 'One of the tables is missing a leg and is unstable.' },
    { title: 'Cabinet lock broken', description: 'The storage cabinet lock is broken and will not stay shut.' },
    { title: 'Squeaky, sticking door', description: 'Door hinges need oiling or replacement; the door sticks when opening.' }
  ],
  MASONRY: [
    { title: 'Cracked wall near stairwell', description: 'A visible crack has formed on the wall near the stairwell — possible safety hazard.' },
    { title: 'Broken floor tiles', description: 'Several floor tiles are cracked and pose a tripping hazard.' },
    { title: 'Ceiling water stains', description: 'Water stains and possible leak damage are visible on the ceiling.' },
    { title: 'Damaged concrete pathway', description: 'The pathway outside the building has uneven, cracked concrete.' },
    { title: 'Loose wall plaster', description: 'Plaster is peeling off the wall near the entrance.' },
    { title: 'Pothole in parking area', description: 'A pothole is forming in the faculty parking area.' }
  ],
  PLUMBING: [
    { title: 'Leaking faucet in restroom', description: 'The faucet in the ground floor restroom has been leaking continuously.' },
    { title: 'Clogged toilet', description: 'One of the toilets is clogged and not flushing properly.' },
    { title: 'No water supply', description: 'There is no water coming from the tap in the room sink.' },
    { title: 'Water leak under sink', description: 'Water is pooling under the sink, likely a pipe leak.' },
    { title: 'Broken flush mechanism', description: 'The toilet flush handle is broken and will not flush.' },
    { title: 'Low water pressure', description: 'Water pressure from the faucet is very weak.' }
  ],
  ELECTRICAL: [
    { title: 'Flickering lights', description: 'The fluorescent lights in the room flicker constantly and need replacement.' },
    { title: 'Broken electrical outlet', description: 'The wall outlet near the podium sparks when used.' },
    { title: 'No power in room', description: 'None of the outlets in the room are working.' },
    { title: 'Exposed wiring', description: 'There is exposed wiring near the ceiling that looks unsafe.' },
    { title: 'Air conditioner will not power on', description: 'The unit power switch does nothing when pressed.' },
    { title: 'Broken light switch', description: 'The light switch by the door is loose and does not turn the lights on reliably.' }
  ],
  AUXILIARY: [
    { title: 'Air conditioning not cooling', description: 'The AC unit is running but not producing cold air.' },
    { title: 'Broken projector mount', description: 'The ceiling-mounted projector bracket is loose and at risk of falling.' },
    { title: 'Pest sightings in room', description: 'There have been pest sightings in the room; needs pest control.' },
    { title: 'Trash not collected', description: 'Garbage bins in the hallway have not been emptied in several days.' },
    { title: 'Whiteboard beyond repair', description: 'The whiteboard surface is too worn to write on clearly.' },
    { title: 'General cleaning needed', description: 'The room needs a thorough cleaning before next use.' }
  ]
}

const UNCATEGORIZED_TEMPLATES = [
  { title: 'Something is broken in the room', description: 'Not sure of the exact issue — please have GSO check the room.' },
  { title: 'Facility issue needs checking', description: 'There appears to be a maintenance issue in this area.' },
  { title: 'Maintenance request', description: 'Please send someone to inspect and assess the reported issue.' }
]

async function main() {
  console.log('Starting seed...')
  
  // Create departments one by one (not in parallel to avoid prepared statement issues)
  console.log('Creating departments...')
  
  // Relabel legacy rows to their official CvSU Main equivalents so existing
  // users and reports keep pointing at the right college.
  const legacyRenames: { from: string; to: string; name: string }[] = [
    { from: 'CBA', to: 'CEMDS', name: 'College of Economics, Management and Development Studies' },
    { from: 'COE', to: 'CED', name: 'College of Education' },
    {
      from: 'CAF',
      to: 'CAFENR',
      name: 'College of Agriculture, Food, Environment and Natural Resources'
    }
  ]
  for (const rename of legacyRenames) {
    const legacy = await prisma.department.findUnique({ where: { code: rename.from } })
    if (legacy) {
      await prisma.department.update({
        where: { id: legacy.id },
        data: { code: rename.to, name: rename.name }
      })
      console.log('Relabeled:', rename.from, '->', rename.to)
    }
  }

  // Official colleges of CvSU Main
  const collegeSeed = [
    { code: 'CAFENR', name: 'College of Agriculture, Food, Environment and Natural Resources', location: 'CAFENR Building' },
    { code: 'CAS', name: 'College of Arts and Sciences', location: 'CAS Building' },
    { code: 'CCJ', name: 'College of Criminal Justice', location: 'CCJ Building' },
    { code: 'CEMDS', name: 'College of Economics, Management and Development Studies', location: 'CEMDS Building' },
    { code: 'CED', name: 'College of Education', location: 'CED Building' },
    { code: 'CEIT', name: 'College of Engineering and Information Technology', location: 'CEIT Building' },
    { code: 'CON', name: 'College of Nursing', location: 'CON Building' },
    { code: 'CSPEAR', name: 'College of Sports, Physical Education and Recreation', location: 'CSPEAR Building' },
    { code: 'CTHM', name: 'College of Tourism and Hospitality Management', location: 'CTHM Building' },
    { code: 'CVMBS', name: 'College of Veterinary Medicine and Biomedical Sciences', location: 'CVMBS Building' },
    { code: 'GS/OLC', name: 'Graduate School and Open Learning College', location: 'Graduate School Building' }
  ] as const

  const collegesByCode = new Map<string, Awaited<ReturnType<typeof prisma.department.upsert>>>()
  for (const college of collegeSeed) {
    const row = await prisma.department.upsert({
      where: { code: college.code },
      update: { name: college.name, description: college.name, location: college.location },
      create: {
        name: college.name,
        code: college.code,
        description: college.name,
        location: college.location
      }
    })
    collegesByCode.set(college.code, row)
    console.log('Created:', row.code)
  }

  const gso = await prisma.department.upsert({
    where: { code: 'GSO' },
    update: {},
    create: {
      name: 'General Services Office',
      code: 'GSO',
      description: 'General Services Office - Handles all facility maintenance and services',
      location: 'GSO Building'
    }
  })
  console.log('Created:', gso.code)

  const ceit = collegesByCode.get('CEIT')!
  const cas = collegesByCode.get('CAS')!

  console.log('Departments created successfully!')

  // Hash passwords
  const hashedPassword = await bcrypt.hash('password123', 10)

  // Create admin user
  const admin = await prisma.user.upsert({
    where: { email: 'admin@cvsu.edu.ph' },
    update: {},
    create: {
      email: 'admin@cvsu.edu.ph',
      password: hashedPassword,
      name: 'System Administrator',
      role: UserRole.ADMIN,
      employeeId: 'ADM001'
    }
  })
  console.log('Admin user created:', admin.email)

  // Create GSO staff
  const gsoStaff1 = await prisma.user.upsert({
    where: { email: 'gso@cvsu.edu.ph' },
    update: {},
    create: {
      email: 'gso@cvsu.edu.ph',
      password: hashedPassword,
      name: 'GSO Staff',
      role: UserRole.GSO_STAFF,
      employeeId: 'GSO001',
      departmentId: gso.id
    }
  })
  console.log('GSO staff created:', gsoStaff1.email)

  // Create additional GSO staff
  const gsoStaff2 = await prisma.user.upsert({
    where: { email: 'gso2@cvsu.edu.ph' },
    update: {},
    create: {
      email: 'gso2@cvsu.edu.ph',
      password: hashedPassword,
      name: 'GSO Personnel',
      role: UserRole.GSO_STAFF,
      employeeId: 'GSO002',
      departmentId: gso.id
    }
  })
  console.log('GSO staff created:', gsoStaff2.email)

  // Create sample student users
  const student1 = await prisma.user.upsert({
    where: { email: 'student1@cvsu.edu.ph' },
    update: {},
    create: {
      email: 'student1@cvsu.edu.ph',
      password: hashedPassword,
      name: 'Pedro Reyes',
      role: UserRole.STUDENT,
      studentId: '2021-00001',
      departmentId: ceit.id
    }
  })
  console.log('Student user created:', student1.email)

  const student2 = await prisma.user.upsert({
    where: { email: 'student2@cvsu.edu.ph' },
    update: {},
    create: {
      email: 'student2@cvsu.edu.ph',
      password: hashedPassword,
      name: 'Ana Garcia',
      role: UserRole.STUDENT,
      studentId: '2021-00002',
      departmentId: cas.id
    }
  })
  console.log('Student user created:', student2.email)

  // Create sample faculty user (can submit reports but doesn't approve)
  const faculty1 = await prisma.user.upsert({
    where: { email: 'faculty@cvsu.edu.ph' },
    update: {},
    create: {
      email: 'faculty@cvsu.edu.ph',
      password: hashedPassword,
      name: 'Engr. Juan Dela Cruz',
      role: UserRole.FACULTY,
      employeeId: 'FAC001',
      departmentId: ceit.id
    }
  })
  console.log('Faculty user created:', faculty1.email)

  // --- Personnel roster (maintenance workers GSO assigns to reports) ---
  console.log('\nCreating personnel roster...')
  const personnelSeed: {
    employeeId: string
    firstName: string
    lastName: string
    specialization: Specialization
    status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE'
    position: string
  }[] = [
    { employeeId: 'WRK-001', firstName: 'Ricardo', lastName: 'Santos', specialization: 'CARPENTRY', status: 'ACTIVE', position: 'Carpenter' },
    { employeeId: 'WRK-002', firstName: 'Manuel', lastName: 'Cruz', specialization: 'CARPENTRY', status: 'ACTIVE', position: 'Carpenter' },
    { employeeId: 'WRK-003', firstName: 'Antonio', lastName: 'Bautista', specialization: 'MASONRY', status: 'ACTIVE', position: 'Mason' },
    { employeeId: 'WRK-004', firstName: 'Rodrigo', lastName: 'Ramos', specialization: 'PLUMBING', status: 'ACTIVE', position: 'Plumber' },
    { employeeId: 'WRK-005', firstName: 'Ferdinand', lastName: 'Torres', specialization: 'PLUMBING', status: 'ACTIVE', position: 'Plumber' },
    { employeeId: 'WRK-006', firstName: 'Eduardo', lastName: 'Mendoza', specialization: 'ELECTRICAL', status: 'ACTIVE', position: 'Electrician' },
    { employeeId: 'WRK-007', firstName: 'Roberto', lastName: 'Aquino', specialization: 'ELECTRICAL', status: 'ACTIVE', position: 'Electrician' },
    { employeeId: 'WRK-008', firstName: 'Danilo', lastName: 'Flores', specialization: 'AUXILIARY', status: 'ACTIVE', position: 'Maintenance Aide' },
    { employeeId: 'WRK-009', firstName: 'Marlon', lastName: 'Villanueva', specialization: 'GENERAL', status: 'ON_LEAVE', position: 'General Maintenance' },
    { employeeId: 'WRK-010', firstName: 'Teodoro', lastName: 'Pascual', specialization: 'GENERAL', status: 'INACTIVE', position: 'General Maintenance' }
  ]

  const personnelByEmployeeId = new Map<string, Awaited<ReturnType<typeof prisma.personnel.upsert>>>()
  for (const p of personnelSeed) {
    const created = await prisma.personnel.upsert({
      where: { employeeId: p.employeeId },
      update: {},
      create: {
        employeeId: p.employeeId,
        firstName: p.firstName,
        lastName: p.lastName,
        fullName: `${p.firstName} ${p.lastName}`,
        specialization: p.specialization,
        status: p.status,
        position: p.position,
        phone: `09${randInt(100000000, 999999999)}`,
        email: `${p.firstName.toLowerCase()}.${p.lastName.toLowerCase()}@cvsu.edu.ph`
      }
    })
    personnelByEmployeeId.set(p.employeeId, created)
  }
  console.log(`Personnel roster ready: ${personnelByEmployeeId.size} workers`)

  const activePersonnelBySpecialization = new Map<Specialization, string[]>()
  for (const p of personnelSeed) {
    if (p.status !== 'ACTIVE') continue
    const id = personnelByEmployeeId.get(p.employeeId)!.id
    const list = activePersonnelBySpecialization.get(p.specialization) ?? []
    list.push(id)
    activePersonnelBySpecialization.set(p.specialization, list)
  }
  function pickPersonnelFor(specialization: Specialization): string {
    const specific = activePersonnelBySpecialization.get(specialization)
    if (specific && specific.length > 0) return pick(specific)
    const general = activePersonnelBySpecialization.get('GENERAL')!
    return pick(general)
  }

  // --- Dummy reports for the demo + Analytics Dashboard ---
  // Set FORCE_SEED_REPORTS=1 to add another batch on top of existing reports
  // (e.g. real reports from manual testing/demo use) instead of skipping.
  const existingReportCount = await prisma.report.count()
  if (existingReportCount > 0 && !process.env.FORCE_SEED_REPORTS) {
    console.log(`\nSkipping dummy report generation — ${existingReportCount} reports already exist.`)
    console.log('(Set FORCE_SEED_REPORTS=1 to add another batch on top, e.g. bun prisma/seed.ts with that env var.)')
  } else {
    console.log('\nGenerating dummy reports...')

    const departments = [...collegesByCode.values(), gso]
    const gsoStaffIds = [gsoStaff1.id, gsoStaff2.id]
    const reporterPool: { id: string; departmentId: string }[] = [
      { id: student1.id, departmentId: ceit.id },
      { id: student2.id, departmentId: cas.id },
      { id: faculty1.id, departmentId: ceit.id }
    ]

    // Weighted final-status funnel — mostly resolved/closed so the Analytics
    // Dashboard has meaningful "resolved" and resolution-time numbers.
    const statusWeights: [ReportStatus, number][] = [
      ['SUBMITTED', 8],
      ['UNDER_REVIEW', 6],
      ['FORWARDED_TO_GSO', 6],
      ['ACKNOWLEDGED', 8],
      ['IN_PROGRESS', 14],
      ['RESOLVED', 34],
      ['REJECTED', 6],
      ['CLOSED', 18]
    ]
    const priorityWeights: [Priority, number][] = [
      ['LOW', 20],
      ['MEDIUM', 40],
      ['HIGH', 25],
      ['URGENT', 15]
    ]
    const categoryWeights: [Category, number][] = [
      ['CARPENTRY', 20],
      ['MASONRY', 15],
      ['PLUMBING', 20],
      ['ELECTRICAL', 25],
      ['AUXILIARY', 20]
    ]

    // How far back (in days) a report of a given final status was submitted —
    // more-progressed/terminal reports skew older so there's room for a
    // realistic multi-step history and the volume spreads across ~6 months.
    const baseAgeRangeByStatus: Record<ReportStatus, [number, number]> = {
      SUBMITTED: [0, 10],
      UNDER_REVIEW: [1, 15],
      FORWARDED_TO_GSO: [2, 20],
      ACKNOWLEDGED: [3, 25],
      IN_PROGRESS: [5, 35],
      RESOLVED: [10, 175],
      REJECTED: [8, 60],
      CLOSED: [20, 180]
    }

    const REPORT_COUNT = 110
    const now = new Date()

    interface ReportPlan {
      createdAt: Date
      status: ReportStatus
      priority: Priority
      category: Category | null
      department: { id: string }
      reporterId: string
      isAnonymous: boolean
      title: string
      description: string
      documentUrl: string | null
      statusSteps: { status: ReportStatus; at: Date; actorId: string; notes: string }[]
      assignedToId: string | null
      personnelId: string | null
      assignmentStatus: TaskStatus | null
      inProgressAt: Date | null
      resolvedAt: Date | null
      closedAt: Date | null
    }

    const plans: ReportPlan[] = []

    for (let i = 0; i < REPORT_COUNT; i++) {
      const status = weightedPick(statusWeights)
      const [minAge, maxAge] = baseAgeRangeByStatus[status]
      const createdAt = daysAgo(randInt(minAge, maxAge))

      const reporter = pick(reporterPool)
      const department = Math.random() < 0.7
        ? departments.find((d) => d.id === reporter.departmentId)!
        : pick(departments)
      const isAnonymous = Math.random() < 0.15

      // GSO only assigns a category once they've acknowledged the report.
      const reachedGSO = status !== 'SUBMITTED' && status !== 'UNDER_REVIEW' && status !== 'FORWARDED_TO_GSO'
      const category = reachedGSO || Math.random() < 0.4 ? weightedPick(categoryWeights) : null

      const template = category ? pick(REPORT_TEMPLATES[category]) : pick(UNCATEGORIZED_TEMPLATES)
      const documentUrl = Math.random() < 0.75
        ? `https://example.com/sample-documents/report-${i + 1}.pdf`
        : null

      // Build the status-history chain leading up to the final status.
      const steps: ReportPlan['statusSteps'] = []
      let cursor = createdAt
      steps.push({ status: 'SUBMITTED', at: cursor, actorId: reporter.id, notes: 'Report submitted' })

      const advance = (s: ReportStatus, actorId: string, notes: string) => {
        cursor = addHours(cursor, randInt(2, 96))
        if (cursor > now) cursor = now
        steps.push({ status: s, at: cursor, actorId, notes })
      }

      const order: ReportStatus[] = ['UNDER_REVIEW', 'FORWARDED_TO_GSO', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']
      const targetIndex = status === 'REJECTED' ? order.indexOf('ACKNOWLEDGED') : order.indexOf(status)

      let inProgressAt: Date | null = null
      let resolvedAt: Date | null = null
      let closedAt: Date | null = null
      let assignedToId: string | null = null
      const gsoActor = pick(gsoStaffIds)

      for (let s = 0; s <= targetIndex; s++) {
        const step = order[s]
        if (step === 'UNDER_REVIEW') advance('UNDER_REVIEW', faculty1.id, 'Reviewed by faculty')
        else if (step === 'FORWARDED_TO_GSO') advance('FORWARDED_TO_GSO', faculty1.id, 'Approved and forwarded to GSO')
        else if (step === 'ACKNOWLEDGED') {
          advance('ACKNOWLEDGED', gsoActor, 'Acknowledged by GSO')
          assignedToId = gsoActor
        } else if (step === 'IN_PROGRESS') {
          advance('IN_PROGRESS', gsoActor, 'Personnel assigned, work in progress')
          inProgressAt = cursor
        } else if (step === 'RESOLVED') {
          advance('RESOLVED', gsoActor, 'Issue resolved')
          resolvedAt = cursor
        } else if (step === 'CLOSED') {
          advance('CLOSED', gsoActor, 'Ticket closed')
          closedAt = cursor
        }
      }

      if (status === 'REJECTED') {
        advance('REJECTED', gsoActor, 'Rejected: not a valid or actionable GSO request')
      }

      let personnelId: string | null = null
      let assignmentStatus: TaskStatus | null = null
      if (inProgressAt && category) {
        personnelId = pickPersonnelFor(CATEGORY_TO_SPECIALIZATION[category])
        assignmentStatus = closedAt || resolvedAt ? 'COMPLETED' : 'IN_PROGRESS'
      }

      plans.push({
        createdAt,
        status,
        priority: weightedPick(priorityWeights),
        category,
        department,
        reporterId: reporter.id,
        isAnonymous,
        title: template.title,
        description: template.description,
        documentUrl,
        statusSteps: steps,
        assignedToId,
        personnelId,
        assignmentStatus,
        inProgressAt,
        resolvedAt,
        closedAt
      })
    }

    // Assign ticket numbers in chronological order, per CvSU-YYYY-MM-XXXX,
    // continuing from any real tickets already in the DB for that month.
    plans.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    const monthCounters = new Map<string, number>()
    const existingTicketNumbers = await prisma.report.findMany({ select: { ticketNumber: true } })
    for (const { ticketNumber } of existingTicketNumbers) {
      const parts = ticketNumber.split('-')
      if (parts.length !== 4) continue
      const key = `${parts[1]}-${parts[2]}`
      const seq = parseInt(parts[3], 10)
      if (!isNaN(seq)) {
        monthCounters.set(key, Math.max(monthCounters.get(key) ?? 0, seq))
      }
    }
    const ticketNumbers = plans.map((p) => {
      const key = `${p.createdAt.getFullYear()}-${String(p.createdAt.getMonth() + 1).padStart(2, '0')}`
      const next = (monthCounters.get(key) ?? 0) + 1
      monthCounters.set(key, next)
      return `CvSU-${key}-${String(next).padStart(4, '0')}`
    })

    let created = 0
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i]
      const building = `${p.department.id === gso.id ? 'GSO' : 'Academic'} Building`
      const hasFeedback = (p.status === 'RESOLVED' || p.status === 'CLOSED') && Math.random() < 0.55

      await prisma.report.create({
        data: {
          ticketNumber: ticketNumbers[i],
          title: p.title,
          description: p.description,
          category: p.category,
          priority: p.priority,
          status: p.status,
          building,
          floor: `${randInt(1, 4)}`,
          room: `Room ${randInt(101, 320)}`,
          documentUrl: p.documentUrl,
          isAnonymous: p.isAnonymous,
          reporterName: p.isAnonymous ? 'Anonymous' : null,
          reporterId: p.reporterId,
          departmentId: p.department.id,
          assignedToId: p.assignedToId,
          createdAt: p.createdAt,
          resolvedAt: p.resolvedAt,
          closedAt: p.closedAt,
          statusHistory: {
            create: p.statusSteps.map((s) => ({
              status: s.status,
              notes: s.notes,
              changedById: s.actorId,
              createdAt: s.at
            }))
          },
          personnelAssignments: p.personnelId
            ? {
                create: {
                  personnelId: p.personnelId,
                  assignedById: p.assignedToId!,
                  assignedAt: p.inProgressAt!,
                  completedAt: p.resolvedAt,
                  status: p.assignmentStatus!,
                  notes: 'Assigned to handle the reported issue'
                }
              }
            : undefined,
          taskSchedules: p.personnelId
            ? {
                create: {
                  personnelId: p.personnelId,
                  startTime: p.inProgressAt!,
                  endTime: p.resolvedAt ?? addHours(p.inProgressAt!, randInt(2, 8)),
                  actualEndTime: p.resolvedAt,
                  status: p.assignmentStatus!
                }
              }
            : undefined,
          comments: p.status !== 'SUBMITTED' && Math.random() < 0.4
            ? {
                create: [
                  {
                    content: 'Thank you for the update, please proceed.',
                    isInternal: false,
                    authorId: p.reporterId
                  },
                  ...(Math.random() < 0.5
                    ? [{
                        content: 'Coordinating schedule with the requester.',
                        isInternal: true,
                        authorId: p.assignedToId ?? pick(gsoStaffIds)
                      }]
                    : [])
                ]
              }
            : undefined,
          feedback: hasFeedback
            ? {
                create: {
                  rating: Math.random() < 0.8 ? randInt(4, 5) : randInt(2, 3),
                  responseTime: Math.random() < 0.8 ? randInt(4, 5) : randInt(2, 3),
                  serviceQuality: Math.random() < 0.8 ? randInt(4, 5) : randInt(2, 3),
                  comment: Math.random() < 0.5 ? 'Resolved quickly, thank you GSO team!' : null,
                  userId: p.reporterId
                }
              }
            : undefined
        }
      })

      created++
      if (created % 20 === 0) console.log(`  ...${created}/${plans.length} reports created`)
    }

    console.log(`Dummy reports created: ${created}`)
  }

  console.log('\n=== Seeding Complete ===')
  console.log('\nTest Accounts:')
  console.log('Admin: admin@cvsu.edu.ph / password123')
  console.log('GSO Staff 1: gso@cvsu.edu.ph / password123')
  console.log('GSO Staff 2: gso2@cvsu.edu.ph / password123')
  console.log('Student 1: student1@cvsu.edu.ph / password123')
  console.log('Student 2: student2@cvsu.edu.ph / password123')
  console.log('Faculty: faculty@cvsu.edu.ph / password123')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })