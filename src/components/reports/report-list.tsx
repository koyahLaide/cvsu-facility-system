'use client'

import { useState, useEffect } from 'react'
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query'
import { ReportCard } from './report-card'
import { ReportDetail } from './report-detail'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Search, ChevronLeft, ChevronRight, Filter } from 'lucide-react'
import { Priority, Category } from '@prisma/client'
import { ReportType } from '@/types/report'
import { STATUS_META, CATEGORY_META } from '@/lib/report-meta'

type Report = ReportType & {
  images?: { id: string; url: string }[]
  _count?: { comments: number }
}

interface PaginatedResponse {
  reports: Report[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

const statusLabels: Record<string, string> = Object.fromEntries(
  Object.entries(STATUS_META).map(([status, meta]) => [status, meta.label])
)

const categoryLabels: Record<Category, string> = Object.fromEntries(
  Object.entries(CATEGORY_META).map(([category, meta]) => [category, meta.label])
) as Record<Category, string>

const priorityLabels: Record<Priority, string> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
  URGENT: 'Urgent',
}

interface ReportListProps {
  fetchUrl?: string
  filters?: Record<string, string>
  showFilters?: boolean
  onReportSelect?: (reportId: string) => void
}

export function ReportList({
  fetchUrl = '/api/reports',
  filters: externalFilters = {},
  showFilters = true,
}: ReportListProps) {
  const [selectedReport, setSelectedReport] = useState<Report | null>(null)
  const [page, setPage] = useState(1)

  // Filter states
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')
  const [priorityFilter, setPriorityFilter] = useState<string>('all')

  const externalFiltersKey = JSON.stringify(externalFilters)
  const queryClient = useQueryClient()

  // Data fetching via TanStack Query (the project standard) — parent
  // components already refresh lists with invalidateQueries({ queryKey: ['reports'] }).
  const { data, isPending } = useQuery({
    queryKey: [
      'reports', fetchUrl, page, debouncedSearch,
      statusFilter, categoryFilter, priorityFilter, externalFiltersKey
    ],
    queryFn: async (): Promise<PaginatedResponse> => {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: '10',
        ...(debouncedSearch && { search: debouncedSearch }),
        ...(statusFilter !== 'all' && { status: statusFilter }),
        ...(categoryFilter !== 'all' && { category: categoryFilter }),
        ...(priorityFilter !== 'all' && { priority: priorityFilter }),
        ...externalFilters,
      })

      const response = await fetch(`${fetchUrl}?${params}`, {
        credentials: 'include'
      })

      if (!response.ok) {
        return {
          reports: [],
          pagination: { page: 1, limit: 10, total: 0, totalPages: 1 }
        }
      }

      return response.json()
    },
    placeholderData: keepPreviousData
  })

  const reports = data?.reports ?? []
  const totalPages = data?.pagination?.totalPages ?? 1
  const total = data?.pagination?.total ?? 0
  const isLoading = isPending

  // Debounce search and reset to page 1
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search)
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [search])

  if (selectedReport) {
    return (
      <ReportDetail
        report={selectedReport}
        open={true}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedReport(null)
            queryClient.invalidateQueries({ queryKey: ['reports'] })
          }
        }}
      />
    )
  }

  return (
    <div className="space-y-4">
      {/* Filters */}
      {showFilters && (
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              placeholder="Search by title, description, or ticket number..."
              className="pl-10"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="flex gap-2 flex-wrap sm:flex-nowrap">
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-35">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {Object.entries(statusLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-35">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                {Object.entries(categoryLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={priorityFilter} onValueChange={setPriorityFilter}>
              <SelectTrigger className="w-30">
                <SelectValue placeholder="Priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Priority</SelectItem>
                {Object.entries(priorityLabels).map(([value, label]) => (
                  <SelectItem key={value} value={value}>
                    {label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      {/* Results count */}
      <div className="text-sm text-muted-foreground">
        {total} report{total !== 1 ? 's' : ''} found
      </div>

      {/* Report list */}
      {isLoading ? (
        <div className="space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="p-4 border rounded-lg">
              <Skeleton className="h-4 w-32 mb-2" />
              <Skeleton className="h-6 w-3/4 mb-2" />
              <Skeleton className="h-4 w-full mb-1" />
              <Skeleton className="h-4 w-2/3" />
            </div>
          ))}
        </div>
      ) : reports.length === 0 ? (
        <div className="text-center py-12">
          <Filter className="h-12 w-12 mx-auto text-gray-300 mb-4" />
          <p className="text-gray-500">No reports found</p>
          <p className="text-sm text-gray-400">Try adjusting your filters</p>
        </div>
      ) : (
        <div className="space-y-3">
          {reports.map((report) => (
            <ReportCard
              key={report.id}
              report={report}
              onClick={() => setSelectedReport(report)}
            />
          ))}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1 || isLoading}
          >
            <ChevronLeft className="h-4 w-4" />
            Previous
          </Button>
          <span className="text-sm text-muted-foreground px-4">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages || isLoading}
          >
            Next
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      )}
    </div>
  )
}
