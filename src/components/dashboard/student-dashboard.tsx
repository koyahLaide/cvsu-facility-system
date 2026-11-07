'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSession } from 'next-auth/react'
import {
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  LayoutDashboard,
  Loader2,
  MapPin,
  Plus,
  Search,
  User
} from 'lucide-react'
import { AppShell, type NavItem } from '@/components/layout/app-shell'
import { StatCard } from '@/components/dashboard/stat-card'
import { ReportsTable } from '@/components/reports/reports-table'
import { TicketDetailsModal } from '@/components/reports/ticket-details-modal'
import { StatusPill } from '@/components/reports/status-pill'
import { ReportForm } from '@/components/reports/report-form'
import { FeedbackForm } from '@/components/reports/feedback-form'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { fetchAllReports } from '@/lib/fetch-all-reports'
import type { ReportType } from '@/types/report'

type Section = 'dashboard' | 'reports' | 'track' | 'account'

const NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'reports', label: 'My Reports', icon: FileText },
  { id: 'track', label: 'Track', icon: MapPin },
  { id: 'account', label: 'Account', icon: User }
]


const PENDING_STATUSES = ['SUBMITTED', 'UNDER_REVIEW', 'FORWARDED_TO_GSO', 'ACKNOWLEDGED', 'IN_PROGRESS']

const selectClass =
  'h-10 rounded-xl border border-[#e2e4dc] bg-white px-3 text-sm text-[#38463a] shadow-sm outline-none transition-colors focus-visible:border-[#2f6b3f] focus-visible:ring-2 focus-visible:ring-[#2f6b3f]/20 dark:border-white/10 dark:bg-[#262626] dark:text-[#ededed]'

function SectionHeading({
  title,
  description,
  action
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-[22px] font-bold tracking-tight text-[#16241a] dark:text-[#ededed]">{title}</h2>
        <p className="text-sm text-[#6a7568] dark:text-[#a1a1a1]">{description}</p>
      </div>
      {action}
    </div>
  )
}

export function StudentDashboard() {
  const { data: session } = useSession()
  const [section, setSection] = useState<Section>('dashboard')
  const [showForm, setShowForm] = useState(false)
  const [selected, setSelected] = useState<ReportType | null>(null)
  const [feedbackFor, setFeedbackFor] = useState<ReportType | null>(null)
  const [trackQuery, setTrackQuery] = useState('')
  const [trackCategory, setTrackCategory] = useState('ALL')
  const [trackStatus, setTrackStatus] = useState('ALL')

  const { data: reports = [], isLoading, refetch } = useQuery({
    queryKey: ['reports'],
    queryFn: fetchAllReports,
    enabled: !!session?.user
  })

  const totals = useMemo(() => {
    const list = reports as ReportType[]
    return {
      total: list.length,
      pending: list.filter((report) => PENDING_STATUSES.includes(report.status)).length,
      resolved: list.filter((report) => report.status === 'RESOLVED' || report.status === 'CLOSED').length
    }
  }, [reports])

  const categories = useMemo(() => {
    const set = new Set<string>()
    ;(reports as ReportType[]).forEach((report) => set.add(report.category ?? 'Not yet assigned'))
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [reports])

  const tracked = useMemo(() => {
    const needle = trackQuery.trim().toLowerCase()
    const list = (reports as ReportType[]).filter((report) => {
      if (trackCategory !== 'ALL' && (report.category ?? 'Not yet assigned') !== trackCategory) return false
      if (trackStatus !== 'ALL' && report.status !== trackStatus) return false
      if (!needle) return true
      return [report.ticketNumber, report.title, report.description, report.category]
        .filter(Boolean)
        .some((field) => String(field).toLowerCase().includes(needle))
    })

    const groups = new Map<string, ReportType[]>()
    list.forEach((report) => {
      const key = report.category ?? 'Not yet assigned'
      groups.set(key, [...(groups.get(key) ?? []), report])
    })
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]))
  }, [reports, trackQuery, trackCategory, trackStatus])

  const recent = useMemo(
    () =>
      [...(reports as ReportType[])]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 4),
    [reports]
  )

  const needsFeedback = useMemo(
    () =>
      (reports as ReportType[]).filter(
        (report) => report.status === 'RESOLVED' && !report.feedback
      ),
    [reports]
  )

  const newReportButton = (
    <Button
      onClick={() => {
        setShowForm(true)
        setSection('dashboard')
      }}
      className="rounded-xl bg-[#2f6b3f] px-4 text-white shadow-sm hover:bg-[#275a35]"
    >
      <Plus className="mr-1.5 h-4 w-4" />
      New Report
    </Button>
  )

  const openReport = (report: ReportType) => setSelected(report)

  const renderLoading = (
    <div className="flex justify-center py-16">
      <Loader2 className="h-7 w-7 animate-spin text-[#8b948a]" />
    </div>
  )

  const renderEmpty = (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#dfe3d6] bg-white/60 px-6 py-16 text-center dark:border-white/10 dark:bg-white/5">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#eaf2df] dark:bg-white/10">
        <Inbox className="h-6 w-6 text-[#4d7a45]" />
      </span>
      <p className="font-semibold text-[#1d2b1f] dark:text-[#ededed]">No reports yet</p>
      <p className="mt-1 max-w-sm text-sm text-[#6a7568] dark:text-[#a1a1a1]">
        When you spot a broken fixture, a leak or anything unsafe on campus, file a report and GSO will
        take it from there.
      </p>
      <Button
        onClick={() => setShowForm(true)}
        className="mt-4 rounded-xl bg-[#2f6b3f] text-white hover:bg-[#275a35]"
      >
        <Plus className="mr-1.5 h-4 w-4" />
        Submit your first report
      </Button>
    </div>
  )

  return (
    <AppShell
      nav={NAV}
      active={section}
      onSelect={(id) => setSection(id as Section)}
      title="Student Dashboard"
      subtitle={`Welcome, ${session?.user?.name ?? 'Student'}`}
    >
      {showForm ? (
        <div className="space-y-4">
          <Button variant="ghost" onClick={() => setShowForm(false)} className="rounded-xl">
            ← Back to dashboard
          </Button>
          <ReportForm
            onSuccess={() => {
              setShowForm(false)
              refetch()
            }}
          />
        </div>
      ) : isLoading ? (
        renderLoading
      ) : section === 'dashboard' ? (
        <div className="space-y-6">
          <SectionHeading
            title="Overview"
            description="Your maintenance requests at a glance"
            action={newReportButton}
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard
              label="Total Reports"
              value={totals.total}
              caption="Submitted reports"
              icon={FileText}
            />
            <StatCard
              label="Pending"
              value={totals.pending}
              caption="With GSO"
              icon={Clock}
              tone="pending"
            />
            <StatCard
              label="Resolved"
              value={totals.resolved}
              caption="Completed"
              icon={CheckCircle2}
              tone="resolved"
            />
          </div>

          <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[1.6fr_1fr]">
            <div className="rounded-2xl border border-[#e7e8e1] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,16,0.04)] dark:border-white/10 dark:bg-[#262626]">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="font-semibold text-[#16241a] dark:text-[#ededed]">Recent reports</h3>
                <button
                  type="button"
                  onClick={() => setSection('reports')}
                  className="text-sm font-medium text-[#2f6b3f] hover:underline dark:text-[#8ed49b]"
                >
                  View all
                </button>
              </div>

              {recent.length === 0 ? (
                <p className="py-6 text-sm text-[#6a7568] dark:text-[#a1a1a1]">
                  Nothing submitted yet — your first report will show up here.
                </p>
              ) : (
                <ul className="divide-y divide-[#eef0e8] dark:divide-white/5">
                  {recent.map((report) => (
                    <li key={report.id}>
                      <button
                        type="button"
                        onClick={() => openReport(report)}
                        className="flex w-full items-center gap-3 py-3 text-left transition-colors hover:bg-[#fafbf7] dark:hover:bg-white/5"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-[#1d2b1f] dark:text-[#ededed]">
                            {report.title}
                          </span>
                          <span className="mt-0.5 block font-mono text-[11.5px] text-[#8b948a]">
                            {report.ticketNumber}
                          </span>
                        </span>
                        <StatusPill status={report.status} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="rounded-2xl border border-[#e7e8e1] bg-gradient-to-br from-[#eef4e4] to-[#e2eddb] p-5 dark:border-white/10 dark:from-[#2a2a2a] dark:to-[#232323]">
              <h3 className="font-semibold text-[#1d3a26] dark:text-[#ededed]">
                {needsFeedback.length > 0 ? 'How did we do?' : 'What happens next'}
              </h3>
              {needsFeedback.length > 0 ? (
                <>
                  <p className="mt-1 text-sm text-[#3f5a44] dark:text-[#b3b3b3]">
                    {needsFeedback.length === 1
                      ? 'One resolved report is waiting for your feedback.'
                      : `${needsFeedback.length} resolved reports are waiting for your feedback.`}
                  </p>
                  <Button
                    onClick={() => setFeedbackFor(needsFeedback[0])}
                    className="mt-3 rounded-xl bg-[#2f6b3f] text-white hover:bg-[#275a35]"
                  >
                    Leave feedback
                  </Button>
                </>
              ) : (
                <>
                  <p className="mt-1 text-sm text-[#3f5a44] dark:text-[#b3b3b3]">
                    GSO reviews every submission, then assigns a maintenance worker. You can follow each
                    step from Track.
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => setSection('track')}
                    className="mt-3 rounded-xl border-[#c3d6b8] bg-white/70 text-[#24522f] hover:bg-white dark:border-white/15 dark:bg-white/10 dark:text-[#e5e5e5]"
                  >
                    Open Track
                  </Button>
                </>
              )}
            </div>
          </div>
        </div>
      ) : section === 'reports' ? (
        <div className="space-y-5">
          <SectionHeading
            title="My Reports"
            description="View and manage your submitted reports"
            action={newReportButton}
          />

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-[#f1f4ea] px-4 py-2.5 text-[13px] text-[#4c5a49] dark:bg-white/5 dark:text-[#b3b3b3]">
            <span>
              <strong className="font-semibold text-[#1d2b1f] dark:text-[#ededed]">{totals.total}</strong>{' '}
              total
            </span>
            <span className="text-[#b9c2b6]">·</span>
            <span>
              <strong className="font-semibold text-[#1d2b1f] dark:text-[#ededed]">{totals.pending}</strong>{' '}
              with GSO
            </span>
            <span className="text-[#b9c2b6]">·</span>
            <span>
              <strong className="font-semibold text-[#1d2b1f] dark:text-[#ededed]">{totals.resolved}</strong>{' '}
              resolved
            </span>
          </div>

          <ReportsTable
            reports={reports as ReportType[]}
            onView={openReport}
            emptyState={renderEmpty}
          />
        </div>
      ) : section === 'track' ? (
        <div className="space-y-5">
          <SectionHeading
            title="Track Reports"
            description="Search your requests and see them grouped by category"
            action={newReportButton}
          />

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8b948a]" />
              <Input
                value={trackQuery}
                onChange={(event) => setTrackQuery(event.target.value)}
                placeholder="Search by ticket number, title or keyword..."
                aria-label="Search tracked reports"
                className="h-10 rounded-xl border-[#e2e4dc] bg-white pl-9 text-sm shadow-sm dark:border-white/10 dark:bg-[#262626]"
              />
            </div>
            <select
              value={trackCategory}
              onChange={(event) => setTrackCategory(event.target.value)}
              aria-label="Filter by category"
              className={selectClass}
            >
              <option value="ALL">All Categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <select
              value={trackStatus}
              onChange={(event) => setTrackStatus(event.target.value)}
              aria-label="Filter by status"
              className={selectClass}
            >
              <option value="ALL">All Status</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="UNDER_REVIEW">Under review</option>
              <option value="FORWARDED_TO_GSO">Forwarded to GSO</option>
              <option value="ACKNOWLEDGED">Acknowledged</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="RESOLVED">Resolved</option>
              <option value="REJECTED">Rejected</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>

          {tracked.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#dfe3d6] bg-white/60 px-6 py-14 text-center dark:border-white/10 dark:bg-white/5">
              <Search className="mx-auto mb-3 h-8 w-8 text-[#b9c2b6]" />
              <p className="font-medium text-[#1d2b1f] dark:text-[#ededed]">No matches in Track</p>
              <p className="mt-1 text-sm text-[#6a7568] dark:text-[#a1a1a1]">
                Clear the search or pick another category to see your requests again.
              </p>
            </div>
          ) : (
            <div className="space-y-5">
              {tracked.map(([category, items]) => (
                <div
                  key={category}
                  className="overflow-hidden rounded-2xl border border-[#e7e8e1] bg-white shadow-[0_1px_2px_rgba(16,24,16,0.04)] dark:border-white/10 dark:bg-[#262626]"
                >
                  <div className="flex items-center justify-between border-b border-[#eef0e8] bg-[#f7f9f2] px-4 py-2.5 dark:border-white/5 dark:bg-white/5">
                    <h3 className="text-sm font-semibold text-[#3f4c3d] dark:text-[#d4d4d4]">{category}</h3>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[11.5px] font-medium text-[#6a7568] shadow-sm dark:bg-white/10 dark:text-[#b3b3b3]">
                      {items.length}
                    </span>
                  </div>
                  <ul className="divide-y divide-[#eef0e8] dark:divide-white/5">
                    {items.map((report) => (
                      <li key={report.id}>
                        <button
                          type="button"
                          onClick={() => openReport(report)}
                          className="flex w-full flex-col gap-2 px-4 py-3 text-left transition-colors hover:bg-[#fafbf7] dark:hover:bg-white/5 sm:flex-row sm:items-center"
                        >
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-semibold text-[#1d2b1f] dark:text-[#ededed]">
                              {report.title}
                            </span>
                            <span className="mt-0.5 block font-mono text-[11.5px] text-[#8b948a]">
                              {report.ticketNumber} ·{' '}
                              {new Date(report.createdAt).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric'
                              })}
                            </span>
                          </span>
                          <StatusPill status={report.status} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-5">
          <SectionHeading title="Account" description="Your details in the facility system" />

          <div className="rounded-2xl border border-[#e7e8e1] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,16,0.04)] dark:border-white/10 dark:bg-[#262626]">
            <div className="flex items-center gap-4">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2f6b3f] text-xl font-semibold text-white">
                {(session?.user?.name ?? 'S').charAt(0).toUpperCase()}
              </span>
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold text-[#16241a] dark:text-[#ededed]">
                  {session?.user?.name ?? 'Student'}
                </p>
                <p className="truncate text-sm text-[#6a7568] dark:text-[#a1a1a1]">
                  {session?.user?.email ?? ''}
                </p>
              </div>
            </div>

            <dl className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-[#f7f9f2] px-4 py-3 dark:bg-white/5">
                <dt className="text-[12.5px] text-[#6a7568] dark:text-[#a1a1a1]">Role</dt>
                <dd className="mt-0.5 font-medium capitalize text-[#1d2b1f] dark:text-[#ededed]">
                  {(session?.user?.role ?? 'student').toString().toLowerCase().replace('_', ' ')}
                </dd>
              </div>
              <div className="rounded-xl bg-[#f7f9f2] px-4 py-3 dark:bg-white/5">
                <dt className="text-[12.5px] text-[#6a7568] dark:text-[#a1a1a1]">Reports filed</dt>
                <dd className="mt-0.5 font-medium text-[#1d2b1f] dark:text-[#ededed]">{totals.total}</dd>
              </div>
            </dl>

            <p className="mt-5 text-sm text-[#6a7568] dark:text-[#a1a1a1]">
              Need to change your name, student number or email? Ask the General Services Office to update
              it for you — profile editing is not available yet.
            </p>
          </div>
        </div>
      )}

      <TicketDetailsModal
        report={selected}
        open={!!selected}
        onOpenChange={(open) => {
          if (!open) {
            setSelected(null)
            refetch()
          }
        }}
        actions={
          selected && selected.status === 'RESOLVED' && !selected.feedback ? (
            <Button
              onClick={() => {
                setFeedbackFor(selected)
                setSelected(null)
              }}
              className="rounded-xl bg-[#2f6b3f] text-white hover:bg-[#275a35]"
            >
              Leave feedback
            </Button>
          ) : null
        }
      />

      <Dialog open={!!feedbackFor} onOpenChange={(open) => !open && setFeedbackFor(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Rate the service</DialogTitle>
            <DialogDescription>
              {feedbackFor?.ticketNumber} · {feedbackFor?.title}
            </DialogDescription>
          </DialogHeader>
          {feedbackFor ? (
            <FeedbackForm
              reportId={feedbackFor.id}
              onSuccess={() => {
                setFeedbackFor(null)
                refetch()
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </AppShell>
  )
}
