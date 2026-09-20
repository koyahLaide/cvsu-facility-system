import { ReportType } from '@/types/report'

// /api/reports is paginated and caps a page at 50, so a bare fetch only ever
// returns the newest 10. Dashboards compute counts/queues client-side from the
// full list, so they need every page.
const PAGE_SIZE = 50

async function fetchReportsPage(page: number) {
  const response = await fetch(`/api/reports?page=${page}&limit=${PAGE_SIZE}`, {
    credentials: 'include',
  })
  const data = await response.json().catch(() => null)
  if (!response.ok) throw new Error(data?.error || `HTTP ${response.status}`)
  return data as { reports?: ReportType[]; pagination?: { totalPages?: number } }
}

export async function fetchAllReports(): Promise<ReportType[]> {
  const first = await fetchReportsPage(1)
  const totalPages = first.pagination?.totalPages ?? 1
  const rest = await Promise.all(
    Array.from({ length: Math.max(0, totalPages - 1) }, (_, i) => fetchReportsPage(i + 2))
  )
  return [first, ...rest].flatMap((page) => page.reports || [])
}
