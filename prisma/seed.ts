import { PrismaClient, UserRole } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('Starting seed...')
  
  // Create departments one by one (not in parallel to avoid prepared statement issues)
  console.log('Creating departments...')
  
  const ceit = await prisma.department.upsert({
    where: { code: 'CEIT' },
    update: {},
    create: {
      name: 'College of Engineering and Information Technology',
      code: 'CEIT',
      description: 'College of Engineering and Information Technology',
      location: 'CEIT Building'
    }
  })
  console.log('Created:', ceit.code)

  const cas = await prisma.department.upsert({
    where: { code: 'CAS' },
    update: {},
    create: {
      name: 'College of Arts and Sciences',
      code: 'CAS',
      description: 'College of Arts and Sciences',
      location: 'CAS Building'
    }
  })
  console.log('Created:', cas.code)

  const cba = await prisma.department.upsert({
    where: { code: 'CBA' },
    update: {},
    create: {
      name: 'College of Business Administration',
      code: 'CBA',
      description: 'College of Business Administration',
      location: 'CBA Building'
    }
  })
  console.log('Created:', cba.code)

  const coe = await prisma.department.upsert({
    where: { code: 'COE' },
    update: {},
    create: {
      name: 'College of Education',
      code: 'COE',
      description: 'College of Education',
      location: 'COE Building'
    }
  })
  console.log('Created:', coe.code)

  const cot = await prisma.department.upsert({
    where: { code: 'COT' },
    update: {},
    create: {
      name: 'College of Technology',
      code: 'COT',
      description: 'College of Technology',
      location: 'COT Building'
    }
  })
  console.log('Created:', cot.code)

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

  const con = await prisma.department.upsert({
    where: { code: 'CON' },
    update: {},
    create: {
      name: 'College of Nursing',
      code: 'CON',
      description: 'College of Nursing',
      location: 'CON Building'
    }
  })
  console.log('Created:', con.code)

  const caf = await prisma.department.upsert({
    where: { code: 'CAF' },
    update: {},
    create: {
      name: 'College of Agriculture',
      code: 'CAF',
      description: 'College of Agriculture, Forestry and Environmental Science',
      location: 'CAF Building'
    }
  })
  console.log('Created:', caf.code)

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