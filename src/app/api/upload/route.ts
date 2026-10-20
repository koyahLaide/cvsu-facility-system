import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { getSupabaseAdmin, DOCUMENT_BUCKET, IMAGE_BUCKET } from '@/lib/supabase'

const ALLOWED_DOCUMENT_MIME = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
]
const ALLOWED_IMAGE_MIME = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp']

const DOCUMENT_EXTS = ['.pdf', '.docx']
const IMAGE_EXTS = ['.jpg', '.jpeg', '.png', '.webp']

const DOCUMENT_SIZE_LIMIT = 10 * 1024 * 1024 // 10 MB
const IMAGE_SIZE_LIMIT = 5 * 1024 * 1024     // 5 MB

// Buckets are private; files are only reachable through the authenticated
// /api/files endpoint (which issues short-lived signed URLs). This keeps
// report documents — including anonymous reports — off the public internet.
async function ensureBucket(
  supabase: ReturnType<typeof getSupabaseAdmin>,
  bucket: string,
  sizeLimit: number
) {
  const { data: buckets } = await supabase.storage.listBuckets()
  const existing = buckets?.find((b) => b.name === bucket)
  if (!existing) {
    const { error } = await supabase.storage.createBucket(bucket, {
      public: false,
      fileSizeLimit: sizeLimit
    })
    if (error) throw new Error(`Failed to create storage bucket: ${error.message}`)
  } else if (existing.public) {
    // Heal buckets that were created public by older versions of this route.
    const { error } = await supabase.storage.updateBucket(bucket, {
      public: false,
      fileSizeLimit: sizeLimit
    })
    if (error) throw new Error(`Failed to make storage bucket private: ${error.message}`)
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const formData = await request.formData()
    const file = formData.get('file') as File | null
    const uploadType = formData.get('type') as string | null

    if (!file) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }
    if (uploadType !== 'document' && uploadType !== 'image') {
      return NextResponse.json(
        { error: 'type must be "document" or "image"' },
        { status: 400 }
      )
    }

    const mimeType = (file.type || '').toLowerCase()
    const fileName = file.name.toLowerCase()

    // Both the MIME type and the file extension must be allowed — previously
    // either one passing was enough, so an HTML file renamed to ".pdf" slipped
    // through and was stored (and served) with its real content type.
    if (uploadType === 'document') {
      const validMime = ALLOWED_DOCUMENT_MIME.includes(mimeType)
      const validExt = DOCUMENT_EXTS.some((ext) => fileName.endsWith(ext))
      if (!validMime || !validExt) {
        return NextResponse.json(
          { error: 'Only PDF and DOCX files are allowed' },
          { status: 400 }
        )
      }
      if (file.size > DOCUMENT_SIZE_LIMIT) {
        return NextResponse.json(
          { error: 'Document must be under 10 MB' },
          { status: 400 }
        )
      }
    } else {
      const validMime = ALLOWED_IMAGE_MIME.includes(mimeType)
      const validExt = IMAGE_EXTS.some((ext) => fileName.endsWith(ext))
      if (!validMime || !validExt) {
        return NextResponse.json(
          { error: 'Only JPG, JPEG, PNG, and WEBP images are allowed' },
          { status: 400 }
        )
      }
      if (file.size > IMAGE_SIZE_LIMIT) {
        return NextResponse.json(
          { error: 'Image must be under 5 MB' },
          { status: 400 }
        )
      }
    }

    const supabase = getSupabaseAdmin()
    const bucket = uploadType === 'document' ? DOCUMENT_BUCKET : IMAGE_BUCKET
    const sizeLimit = uploadType === 'document' ? DOCUMENT_SIZE_LIMIT : IMAGE_SIZE_LIMIT

    await ensureBucket(supabase, bucket, sizeLimit)

    const ext = fileName.split('.').pop() ?? 'bin'
    // Storage paths are namespaced by the uploader's user ID — /api/files
    // uses this prefix to authorize access to not-yet-submitted uploads.
    const storagePath = `reports/${session.user.id}-${Date.now()}.${ext}`

    const bytes = await file.arrayBuffer()
    const { error: uploadError } = await supabase.storage
      .from(bucket)
      .upload(storagePath, bytes, { contentType: mimeType, upsert: false })

    if (uploadError) {
      console.error('[Upload] Supabase error:', uploadError)
      return NextResponse.json(
        { error: `Upload failed: ${uploadError.message}` },
        { status: 500 }
      )
    }

    // Return the app-relative proxy path, not a public storage URL. The
    // endpoint checks the session and report ownership before issuing a
    // short-lived signed URL for the actual bytes.
    return NextResponse.json({ url: `/api/files/${bucket}/${storagePath}` })
  } catch (error) {
    console.error('[Upload] Error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Upload failed' },
      { status: 500 }
    )
  }
}
