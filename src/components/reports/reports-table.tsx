'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { ArrowUpDown, Building2, Calendar, ChevronLeft, ChevronRight, Eye, MapPin, MoreVertical, Search } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  PRIORITY_OPTIONS,
  PriorityBadge,
  STATUS_OPTIONS,
  StatusPill,
  priorityEdge
} from '@/components/reports/status-pill'
import { cn } from '@/lib/utils'
import type { ReportType } from '@/types/report'

const PAGE_SIZE = 8

function reportLocation(report: ReportType): string {
  const parts = [report.building, report.floor, report.room, report.specificLocation].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : report.department?.code ?? '—'
}

function formatDate(value: string | Date) {
  const date = new Date(value)
  return {
    day: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
    time: date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
  }
}

const selectClass =
  'h-10 rounded-xl border border-[#e2e4dc] bg-white px-3 text-sm text-[#38463a] shadow-sm outline-none transition-colors focus-visible:border-[#2f6b3f] focus-visible:ring-2 focus-visible:ring-[#2f6b3f]/20 dark:border-white/10 dark:bg-[#262626] dark:text-[#ededed]'

interface ReportsTableProps {
  reports: ReportType[]
  onView: (report: ReportType) => void
  emptyState?: ReactNode
  /** Pin the table to one status (used by queue/queue-style sections). */
  statusFilter?: string
}

export function ReportsTable({ reports, onView, emptyState, statusFilter }: ReportsTableProps) {
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('ALL')
  const [priority, setPriority] = useState('ALL')
  const [sort, setSort] = useState('newest')
  const [page, setPage] = useState(1)

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()

    const pinnedStatus = statusFilter ?? status

    const rows = reports.filter((report) => {
      if (pinnedStatus !== 'ALL' && report.status !== pinnedStatus) return false
      if (priority !== 'ALL' && report.priority !== priority) return false
      if (!needle) return true

      return [report.ticketNumber, report.title, report.description, report.category, reportLocation(report)]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(needle))
    })

    const weight: Record<string, number> = { URGENT: 4, HIGH: 3, MEDIUM: 2, LOW: 1 }

    return [...rows].sort((a, b) => {
      if (sort === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      }
      if (sort === 'priority') {
        return (weight[b.priority] ?? 0) - (weight[a.priority] ?? 0)
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    })
  }, [reports, query, status, priority, sort, statusFilter])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const start = (currentPage - 1) * PAGE_SIZE
  const rows = filtered.slice(start, start + PAGE_SIZE)

  const resetTo = (setter: (value: string) => void) => (value: string) => {
    setter(value)
    setPage(1)
  }

  if (reports.length === 0 && emptyState) {
    return <>{emptyState}</>
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b948a]" />
          <Input
            value={query}
            onChange={(event) => {
              setQuery(event.target.value)
              setPage(1)
            }}
            placeholder="Search ticket (e.g., window, aircon, hazard)..."
            aria-label="Search reports"
            className="h-10 rounded-xl border-[#e2e4dc] bg-white pl-9 text-sm shadow-sm dark:border-white/10 dark:bg-[#262626]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {statusFilter ? null : (
            <select
              value={status}
              onChange={(event) => resetTo(setStatus)(event.target.value)}
              aria-label="Filter by status"
              className={selectClass}
            >
              <option value="ALL">All Status</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          )}

          <select
            value={priority}
            onChange={(event) => resetTo(setPriority)(event.target.value)}
            aria-label="Filter by priority"
            className={selectClass}
          >
            <option value="ALL">All Priority</option>
            {PRIORITY_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(event) => resetTo(setSort)(event.target.value)}
            aria-label="Sort reports"
            className={selectClass}
          >
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="priority">Priority</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#e7e8e1] bg-white shadow-[0_1px_2px_rgba(16,24,16,0.04)] dark:border-white/10 dark:bg-[#262626]">
        {rows.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <Search className="mb-3 h-9 w-9 text-[#b9c2b6]" />
            <p className="font-medium">No reports match these filters</p>
            <p className="mt-1 text-sm text-[#6a7568] dark:text-[#a1a1a1]">
              Try a different search term, or clear the status and priority filters.
            </p>
            <Button
              variant="outline"
              className="mt-4 rounded-xl"
              onClick={() => {
                setQuery('')
                if (!statusFilter) setStatus('ALL')
                setPriority('ALL')
                setPage(1)
              }}
            >
              Clear filters
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left">
              <thead>
                <tr className="bg-[#f1f4ea] text-[12px] font-semibold uppercase tracking-wide text-[#58644f] dark:bg-white/5 dark:text-[#a1a1a1]">
                  <th className="px-4 py-3 font-semibold">Ticket ID</th>
                  <th className="px-4 py-3 font-semibold">Request / Description</th>
                  <th className="px-4 py-3 font-semibold">Location</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">Date Submitted</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Priority</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((report) => {
                  const when = formatDate(report.createdAt)
                  return (
                    <tr
                      key={report.id}
                      className="group border-t border-[#eef0e8] transition-colors hover:bg-[#fafbf7] dark:border-white/5 dark:hover:bg-white/5"
                    >
                      <td className="relative px-4 py-3">
                        <span
                          aria-hidden
                          className={cn(
                            'absolute inset-y-2 left-0 w-[3px] rounded-full transition-opacity',
                            priorityEdge(report.priority),
                            'opacity-70 group-hover:opacity-100'
                          )}
                        />
                        <span className="whitespace-nowrap font-mono text-[12.5px] text-[#4c584a] dark:text-[#b3b3b3]">
                          {report.ticketNumber}
                        </span>
                      </td>
                      <td className="max-w-[220px] px-4 py-3">
                        <p className="truncate font-semibold text-[#1d2b1f] dark:text-[#ededed]">{report.title}</p>
                        <p className="truncate text-xs text-[#7b8578] dark:text-[#93a091]">{report.description}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="flex items-start gap-1.5 text-[13px] text-[#48553f] dark:text-[#b3b3b3]">
                          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8b948a]" />
                          <span className="line-clamp-2">{reportLocation(report)}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-1.5 text-[13px] text-[#48553f] dark:text-[#b3b3b3]">
                          <Building2 className="h-3.5 w-3.5 shrink-0 text-[#8b948a]" />
                          {report.category ?? 'Not yet assigned'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="flex items-start gap-1.5 text-[13px] text-[#48553f] dark:text-[#b3b3b3]">
                          <Calendar className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#8b948a]" />
                          <span>
                            {when.day}
                            <span className="block text-[11.5px] text-[#8b948a]">{when.time}</span>
                          </span>
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <StatusPill status={report.status} />
                      </td>
                      <td className="px-4 py-3">
                        <PriorityBadge priority={report.priority} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`View ${report.ticketNumber}`}
                            className="h-8 w-8 rounded-lg border border-[#e7e8e1] bg-white text-[#48553f] hover:bg-[#f1f4ea] dark:border-white/10 dark:bg-transparent dark:text-[#c4c4c4]"
                            onClick={() => onView(report)}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                variant="ghost"
                                size="icon"
                                aria-label={`More actions for ${report.ticketNumber}`}
                                className="h-8 w-8 rounded-lg border border-[#e7e8e1] bg-white text-[#48553f] hover:bg-[#f1f4ea] dark:border-white/10 dark:bg-transparent dark:text-[#c4c4c4]"
                              >
                                <MoreVertical className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-48">
                              <DropdownMenuItem onClick={() => onView(report)}>View ticket</DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => navigator.clipboard?.writeText(report.ticketNumber)}
                              >
                                Copy ticket number
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {rows.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#eef0e8] px-4 py-3 dark:border-white/5">
            <p className="text-sm text-[#6a7568] dark:text-[#a1a1a1]">
              Showing {start + 1}–{start + rows.length} of {filtered.length}{' '}
              {filtered.length === 1 ? 'report' : 'reports'}
            </p>
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                size="icon"
                aria-label="Previous page"
                disabled={currentPage === 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                className="h-8 w-8 rounded-lg"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              {Array.from({ length: totalPages }, (_, index) => index + 1)
                .filter(
                  (pageNumber) =>
                    pageNumber === 1 ||
                    pageNumber === totalPages ||
                    Math.abs(pageNumber - currentPage) <= 1
                )
                .map((pageNumber, index, list) => (
                  <span key={pageNumber} className="flex items-center gap-1">
                    {index > 0 && pageNumber - list[index - 1] > 1 ? (
                      <span className="px-1 text-sm text-[#8b948a]">…</span>
                    ) : null}
                    <Button
                      size="icon"
                      variant={pageNumber === currentPage ? 'default' : 'outline'}
                      onClick={() => setPage(pageNumber)}
                      aria-current={pageNumber === currentPage ? 'page' : undefined}
                      className={cn(
                        'h-8 w-8 rounded-lg text-sm',
                        pageNumber === currentPage && 'bg-[#2f6b3f] text-white hover:bg-[#275a35]'
                      )}
                    >
                      {pageNumber}
                    </Button>
                  </span>
                ))}
              <Button
                variant="outline"
                size="icon"
                aria-label="Next page"
                disabled={currentPage === totalPages}
                onClick={() => setPage((value) => Math.min(totalPages, value + 1))}
                className="h-8 w-8 rounded-lg"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : null}
      </div>

      <p className="flex items-center gap-1.5 text-xs text-[#8b948a]">
        <ArrowUpDown className="h-3 w-3" />
        Sort and filters apply to all of your reports, not just this page.
      </p>
    </div>
  )
}
