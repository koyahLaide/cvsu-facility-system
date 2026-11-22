'use client'

import { useMemo, useState, type ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSession } from 'next-auth/react'
import {
  ArrowRightCircle,
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  LayoutDashboard,
  Loader2,
  Plus
} from 'lucide-react'
import { AppShell, type NavItem } from '@/components/layout/app-shell'
import { StatCard } from '@/components/dashboard/stat-card'
import { ReportsTable } from '@/components/reports/reports-table'
import { ReportForm } from '@/components/reports/report-form'
import { TicketDetailsModal } from '@/components/reports/ticket-details-modal'
import { Button } from '@/components/ui/button'
import { StatusPill } from '@/components/reports/status-pill'
import { fetchAllReports } from '@/lib/fetch-all-reports'
import type { ReportType } from '@/types/report'

type Section = 'dashboard' | 'submit' | 'new' | 'pending' | 'forwarded'

const NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'submit', label: 'New Report', icon: Plus },
  { id: 'new', label: 'Submitted', icon: Inbox },
  { id: 'pending', label: 'Pending', icon: Clock },
  { id: 'forwarded', label: 'Forwarded', icon: ArrowRightCircle }
]

function Empty({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#dfe3d6] bg-white/60 px-6 py-16 text-center dark:border-white/10 dark:bg-white/5">
      <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#eaf2df] dark:bg-white/10">
        <CheckCircle2 className="h-6 w-6 text-[#4d7a45]" />
      </span>
      <p className="font-medium text-[#1d2b1f] dark:text-[#ededed]">{message}</p>
    </div>
  )
}

export function FacultyDashboard() {
  const { data: session } = useSession()
  const [section, setSection] = useState<Section>('dashboard')
  const [selected, setSelected] = useState<ReportType | null>(null)

  const { data: reports = [], isLoading, refetch } = useQuery({
    queryKey: ['reports'],
    queryFn: fetchAllReports,
    enabled: !!session?.user
  })

  const list = reports as ReportType[]

  const totals = useMemo(
    () => ({
      total: list.length,
      new: list.filter((report) => report.status === 'SUBMITTED').length,
      pending: list.filter((report) => report.status === 'UNDER_REVIEW').length,
      forwarded: list.filter((report) => report.status === 'FORWARDED_TO_GSO').length,
      resolved: list.filter((report) => report.status === 'RESOLVED').length
    }),
    [list]
  )

  const recent = useMemo(
    () =>
      [...list]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 5),
    [list]
  )

  const heading = (title: string, description: string, action?: ReactNode) => (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-[22px] font-bold tracking-tight text-[#16241a] dark:text-[#ededed]">
          {title}
        </h2>
        <p className="text-sm text-[#6a7568] dark:text-[#a1a1a1]">{description}</p>
      </div>
      {action}
    </div>
  )

  const newReportButton = (
    <Button
      onClick={() => setSection('submit')}
      className="rounded-xl bg-[#2f6b3f] px-4 text-white shadow-sm hover:bg-[#275a35]"
    >
      <Plus className="mr-1.5 h-4 w-4" />
      New Report
    </Button>
  )

  const sectionContent = () => {
    if (section === 'submit') {
      return (
        <div className="space-y-4">
          <Button variant="ghost" onClick={() => setSection('dashboard')} className="rounded-xl">
            ← Back to dashboard
          </Button>
          <ReportForm
            onSuccess={() => {
              refetch()
              setSection('new')
            }}
          />
        </div>
      )
    }

    if (section === 'new') {
      return (
        <>
          {heading(
            'Submitted',
            'Reports you filed that are waiting for a review',
            newReportButton
          )}
          <ReportsTable
            reports={list}
            statusFilter="SUBMITTED"
            onView={setSelected}
            emptyState={<Empty message="Nothing waiting — you have no reports awaiting review." />}
          />
        </>
      )
    }

    if (section === 'pending') {
      return (
        <>
          {heading('Under Review', 'Your reports currently being reviewed')}
          <ReportsTable
            reports={list}
            statusFilter="UNDER_REVIEW"
            onView={setSelected}
            emptyState={<Empty message="No reports under review." />}
          />
        </>
      )
    }

    if (section === 'forwarded') {
      return (
        <>
          {heading('Forwarded to GSO', 'Your reports sent to the General Services Office')}
          <ReportsTable
            reports={list}
            statusFilter="FORWARDED_TO_GSO"
            onView={setSelected}
            emptyState={<Empty message="Nothing forwarded to GSO yet." />}
          />
        </>
      )
    }

    return (
      <>
        {heading('Overview', 'Your maintenance requests at a glance', newReportButton)}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Reports"
            value={totals.total}
            caption="Filed by you"
            icon={FileText}
          />
          <StatCard
            label="Submitted"
            value={totals.new}
            caption="Awaiting review"
            icon={Inbox}
            tone="pending"
          />
          <StatCard
            label="Forwarded"
            value={totals.forwarded}
            caption="Sent to GSO"
            icon={ArrowRightCircle}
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

        <div className="mt-6 rounded-2xl border border-[#e7e8e1] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,16,0.04)] dark:border-white/10 dark:bg-[#262626]">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="font-semibold text-[#16241a] dark:text-[#ededed]">Recent reports</h3>
            <button
              type="button"
              onClick={() => setSection('new')}
              className="text-sm font-medium text-[#2f6b3f] hover:underline dark:text-[#8ed49b]"
            >
              View new
            </button>
          </div>

          {recent.length === 0 ? (
            <div className="py-6">
              <p className="text-sm text-[#6a7568] dark:text-[#a1a1a1]">
                You have not filed a report yet. Spotted a broken fixture, a leak or anything unsafe
                on campus? File it here and GSO takes it from there.
              </p>
              <div className="mt-3">{newReportButton}</div>
            </div>
          ) : (
            <ul className="divide-y divide-[#eef0e8] dark:divide-white/5">
              {recent.map((report) => (
                <li key={report.id}>
                  <button
                    type="button"
                    onClick={() => setSelected(report)}
                    className="flex w-full items-center gap-3 py-3 text-left transition-colors hover:bg-[#fafbf7] dark:hover:bg-white/5"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-[#1d2b1f] dark:text-[#ededed]">
                        {report.title}
                      </span>
                      <span className="mt-0.5 block font-mono text-[11.5px] text-[#8b948a]">
                        {report.ticketNumber} · {report.department?.code ?? ''}
                      </span>
                    </span>
                    <StatusPill status={report.status} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </>
    )
  }

  return (
    <AppShell
      nav={NAV}
      active={section}
      onSelect={(id) => setSection(id as Section)}
      title="Professor Dashboard"
      subtitle={`Welcome, ${session?.user?.name ?? 'Faculty'}`}
    >
      {isLoading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-[#8b948a]" />
        </div>
      ) : (
        sectionContent()
      )}

      <TicketDetailsModal
        report={selected}
        open={!!selected}
        onOpenChange={(open) => !open && setSelected(null)}
      />
    </AppShell>
  )
}
