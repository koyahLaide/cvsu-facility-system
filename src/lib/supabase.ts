import { createClient } from '@supabase/supabase-js'

let _client: ReturnType<typeof createClient> | null = null

export function getSupabaseAdmin() {
  if (_client) return _client

  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !key) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY. ' +
      'Add them to .env and Vercel environment variables.'
    )
  }

  _client = createClient(url, key, { auth: { persistSession: false } })
  return _client
}

export const DOCUMENT_BUCKET = 'report-documents'
export const IMAGE_BUCKET = 'report-images'
