import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  // Update GSO_STAFF to GSO
  const gsoResult = await prisma.$executeRaw`UPDATE User SET role = 'GSO' WHERE role = 'GSO_STAFF'`
  console.log(`Updated ${gsoResult} GSO staff users`)

  // Update FACULTY to PROFESSOR
  const facultyResult = await prisma.$executeRaw`UPDATE User SET role = 'PROFESSOR' WHERE role = 'FACULTY'`
  console.log(`Updated ${facultyResult} faculty users to professors`)

  console.log('\nRole migration complete!')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
