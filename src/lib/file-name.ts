// Stored document references end with the storage path, e.g.
// "/api/files/report-documents/reports/<userId>-<ts>.pdf". The last segment is
// the only part worth showing in a ticket, so both ticket views read the name
// from it instead of printing the whole opaque URL.
export function documentFileName(url: string): string {
  const path = url.split('?')[0].split('#')[0]
  const last = path.split('/').filter(Boolean).pop() ?? 'Document'
  // Uploads are stamped '<userId>-<timestamp>.pdf'; the id prefix is noise in a
  // ticket, so only the filename itself is shown.
  return decodeURIComponent(last).replace(/^c[a-z0-9]{20,30}-/, '')
}

/** Same reference, plus the flag that makes the file route return an attachment. */
export function documentDownloadUrl(url: string): string {
  return `${url}${url.includes('?') ? '&' : '?'}download=1`
}
