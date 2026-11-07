'use client'

import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSession } from 'next-auth/react'
import {
  ArrowRightCircle,
  CheckCircle2,
  Clock,
  FileText,
  Inbox,
  LayoutDashboard,
  Loader2
} from 'lucide-react'
import { AppShell, type NavItem } from '@/components/layout/app-shell'
import { StatCard } from '@/components/dashboard/stat-card'
import { ReportsTable } from '@/components/reports/reports-table'
import { TicketDetailsModal } from '@/components/reports/ticket-details-modal'
import { StatusPill } from '@/components/reports/status-pill'
import { fetchAllReports } from '@/lib/fetch-all-reports'
import type { ReportType } from '@/types/report'

type Section = 'dashboard' | 'new' | 'pending' | 'forwarded'

const NAV: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'new', label: 'New', icon: Inbox },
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

  const { data: reports = [], isLoading } = useQuery({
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

  const heading = (title: string, description: string) => (
    <div className="mb-5">
      <h2 className="text-[22px] font-bold tracking-tight text-[#16241a] dark:text-[#ededed]">
        {title}
      </h2>
      <p className="text-sm text-[#6a7568] dark:text-[#a1a1a1]">{description}</p>
    </div>
  )

  const sectionContent = () => {
    if (section === 'new') {
      return (
        <>
          {heading('New Reports', 'Reports waiting for your review')}
          <ReportsTable
            reports={list}
            statusFilter="SUBMITTED"
            onView={setSelected}
            emptyState={<Empty message="All caught up — no new reports." />}
          />
        </>
      )
    }

    if (section === 'pending') {
      return (
        <>
          {heading('Under Review', 'Reports currently being reviewed')}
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
          {heading('Forwarded to GSO', 'Reports sent to the General Services Office')}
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
        {heading('Overview', 'Requests filed from your college')}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label="Total Reports"
            value={totals.total}
            caption="In your college"
            icon={FileText}
          />
          <StatCard label="New" value={totals.new} caption="Awaiting review" icon={Inbox} tone="pending" />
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
            <p className="py-6 text-sm text-[#6a7568] dark:text-[#a1a1a1]">
              No reports have been filed from your college yet.
            </p>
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
      subtitle={`${session?.user?.name ?? 'Faculty'} · College reports`}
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
