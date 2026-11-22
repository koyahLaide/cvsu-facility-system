import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { prisma } from '@/lib/db'
import { getSupabaseAdmin, DOCUMENT_BUCKET, IMAGE_BUCKET } from '@/lib/supabase'
import { isGSOOrAdmin, isFaculty } from '@/lib/permissions'

const ALLOWED_BUCKETS = new Set([DOCUMENT_BUCKET, IMAGE_BUCKET])
const SIGNED_URL_TTL_SECONDS = 300 // 5 minutes — long enough to open/download

// GET /api/files/[bucket]/[...storagePath]
//
// Files live in private Supabase buckets; nothing is publicly reachable.
// This endpoint is the only way in: it checks the session, decides whether
// this user may see the requested file, then redirects to a short-lived
// signed URL. Access rules:
//   - GSO/ADMIN: any file in the two report buckets
//   - the file's report owner (reporter): their own document/photo
//   - faculty of the report's department: their department's reports
//   - the uploader themself: files they just uploaded but have not yet
//     attached to a report (form preview), matched by the user-ID prefix
//     that /api/upload stamps into every storage path
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { path } = await params
    const [bucket, ...rest] = path ?? []
    const storagePath = rest.join('/')

    if (!bucket || !storagePath || !ALLOWED_BUCKETS.has(bucket) || storagePath.includes('..')) {
      return NextResponse.json({ error: 'File not found' }, { status: 404 })
    }

    // ?download=1 makes the signed URL arrive as an attachment, so "Download"
    // saves the file instead of opening the browser's inline preview.
    const asAttachment = request.nextUrl.searchParams.has('download')

    // Suffix that stored report references end with, e.g.
    // "/api/files/report-documents/reports/<userId>-<ts>.pdf"
    const referenceSuffix = `/${bucket}/${storagePath}`

    const report = await prisma.report.findFirst({
      where: {
        OR: [
          { documentUrl: { endsWith: referenceSuffix } },
          { images: { some: { url: { endsWith: referenceSuffix } } } }
        ]
      },
      select: { reporterId: true, departmentId: true }
    })

    const user = session.user
    let allowed = isGSOOrAdmin(user.role)

    if (!allowed && report) {
      allowed =
        report.reporterId === user.id ||
        (isFaculty(user.role) && !!user.departmentId && report.departmentId === user.departmentId)
    }

    if (!allowed && !report) {
      // Not attached to any report yet — only the uploader may preview it.
      allowed = storagePath.startsWith(`reports/${user.id}-`)
    }

    if (!allowed) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const supabase = getSupabaseAdmin()
    const fileName = storagePath.split('/').filter(Boolean).pop() ?? 'document'
    const { data, error } = await supabase.storage
      .from(bucket)
      .createSignedUrl(
        storagePath,
        SIGNED_URL_TTL_SECONDS,
        asAttachment ? { download: fileName } : undefined
      )

    if (error || !data?.signedUrl) {
      console.error('[Files] signed URL error:', error?.message)
      return NextResponse.json({ error: 'File not found' }, { status: 404 })
    }

    return NextResponse.redirect(data.signedUrl, 302)
  } catch (error) {
    console.error('[Files] Error:', error)
    return NextResponse.json({ error: 'Failed to load file' }, { status: 500 })
  }
}
