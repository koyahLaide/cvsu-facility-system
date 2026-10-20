// One-off migration (ran 2026-10-20): report documents/photos used to live in
// PUBLIC Supabase buckets and were stored in the DB as full public URLs.
// Files are now served through the authenticated /api/files endpoint, so this
// script rewrites existing references and makes both buckets private.
// Safe to re-run: only rows still matching the old public-URL shape are touched.
// Run with: node --env-file=.env prisma/migrate-files-to-private.mjs
import { PrismaClient } from '@prisma/client'
import { createClient } from '@supabase/supabase-js'

const prisma = new PrismaClient()

const PUBLIC_URL_RE =
  /^https?:\/\/[^/]+\/storage\/v1\/object\/public\/(report-documents|report-images)\/(.+)$/

function toProxyPath(publicUrl) {
  const m = publicUrl.match(PUBLIC_URL_RE)
  if (!m) return null
  return `/api/files/${m[1]}/${m[2]}`
}

async function main() {
  let migrated = 0

  const reports = await prisma.report.findMany({
    where: { documentUrl: { contains: '/storage/v1/object/public/' } },
    select: { id: true, ticketNumber: true, documentUrl: true }
  })
  for (const r of reports) {
    const next = toProxyPath(r.documentUrl)
    if (!next) continue
    await prisma.report.update({ where: { id: r.id }, data: { documentUrl: next } })
    migrated++
    console.log(`  report ${r.ticketNumber}: documentUrl -> ${next}`)
  }

  const images = await prisma.image.findMany({
    where: { url: { contains: '/storage/v1/object/public/' } },
    select: { id: true, url: true }
  })
  for (const img of images) {
    const next = toProxyPath(img.url)
    if (!next) continue
    await prisma.image.update({ where: { id: img.id }, data: { url: next } })
    migrated++
    console.log(`  image ${img.id}: url -> ${next}`)
  }

  console.log(`Rewrote ${migrated} URL(s) to /api/files/...`)

  // Make both buckets private (and enforce size limits).
  const supabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY)
  const limits = { 'report-documents': 10 * 1024 * 1024, 'report-images': 5 * 1024 * 1024 }
  for (const [bucket, fileSizeLimit] of Object.entries(limits)) {
    const { error } = await supabase.storage.updateBucket(bucket, { public: false, fileSizeLimit })
    if (error) {
      // Bucket may not exist yet — create it private instead.
      const { error: createErr } = await supabase.storage.createBucket(bucket, { public: false, fileSizeLimit })
      if (createErr) throw new Error(`${bucket}: ${error.message} / create: ${createErr.message}`)
      console.log(`Created private bucket: ${bucket}`)
    } else {
      console.log(`Bucket private: ${bucket}`)
    }
  }

  const remaining = await prisma.report.count({ where: { documentUrl: { contains: '/storage/v1/object/public/' } } })
  const remainingImgs = await prisma.image.count({ where: { url: { contains: '/storage/v1/object/public/' } } })
  console.log(`Remaining public-style references — reports: ${remaining}, images: ${remainingImgs}`)
}

main()
  .catch((e) => { console.error(e); process.exit(1) })
  .finally(() => prisma.$disconnect())
