import { cn } from '@/lib/utils'
import type { ReportStatus } from '@/types/report'

// One status palette for the whole app: green means resolved and nothing else,
// amber/orange is reserved for acknowledged, and the workflow states before it
// stay in the blue/violet family so "acknowledged" reads as a distinct step
// rather than a second kind of success.
const STATUS_STYLES: Record<ReportStatus, string> = {
  SUBMITTED: 'bg-[#eef0ea] text-[#4b5548] dark:bg-white/10 dark:text-[#cdd6ca]',
  UNDER_REVIEW: 'bg-[#e3f2fb] text-[#25677f] dark:bg-[#122e38] dark:text-[#93d3e6]',
  FORWARDED_TO_GSO: 'bg-[#eae7fb] text-[#5b46b3] dark:bg-[#271f4a] dark:text-[#c0b6f5]',
  ACKNOWLEDGED: 'bg-[#fbf1dd] text-[#8a6216] dark:bg-[#33290f] dark:text-[#e8c47a]',
  IN_PROGRESS: 'bg-[#e2edfb] text-[#2b5f9c] dark:bg-[#17293f] dark:text-[#9ac4f0]',
  RESOLVED: 'bg-[#d9efdc] text-[#276b3a] dark:bg-[#16351f] dark:text-[#8ed49b]',
  REJECTED: 'bg-[#fbe4e4] text-[#a1342f] dark:bg-[#3a1c1c] dark:text-[#f0a7a2]',
  CLOSED: 'bg-[#e8e8e8] text-[#555c55] dark:bg-white/10 dark:text-[#b8c0b7]'
}

const STATUS_LABELS: Record<ReportStatus, string> = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under review',
  FORWARDED_TO_GSO: 'Forwarded to GSO',
  ACKNOWLEDGED: 'Acknowledged',
  IN_PROGRESS: 'In progress',
  RESOLVED: 'Resolved',
  REJECTED: 'Rejected',
  CLOSED: 'Closed'
}

const PRIORITY_STYLES: Record<string, { dot: string; text: string; bg: string }> = {
  URGENT: { dot: 'bg-[#a1342f]', text: 'text-[#7d1f1b] dark:text-[#f4bdb9]', bg: 'bg-[#f8d9d6] dark:bg-[#421f1e]' },
  HIGH: { dot: 'bg-[#d5433a]', text: 'text-[#a1342f] dark:text-[#f0a7a2]', bg: 'bg-[#fbe7e5] dark:bg-[#3a1c1c]' },
  MEDIUM: { dot: 'bg-[#e0a12f]', text: 'text-[#8a6216] dark:text-[#e8c47a]', bg: 'bg-[#fbf1dd] dark:bg-[#33290f]' },
  LOW: { dot: 'bg-[#4b9b5e]', text: 'text-[#2c6b3d] dark:text-[#8ed49b]', bg: 'bg-[#e6f2e2] dark:bg-[#16351f]' }
}

const FALLBACK_PRIORITY = PRIORITY_STYLES.MEDIUM

export function statusLabel(status: ReportStatus | string): string {
  return STATUS_LABELS[status as ReportStatus] ?? String(status).replace(/_/g, ' ').toLowerCase()
}

export function StatusPill({ status, className }: { status: ReportStatus; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-medium capitalize',
        STATUS_STYLES[status] ?? STATUS_STYLES.SUBMITTED,
        className
      )}
    >
      {statusLabel(status)}
    </span>
  )
}

export function PriorityBadge({ priority, className }: { priority: string; className?: string }) {
  const style = PRIORITY_STYLES[priority] ?? FALLBACK_PRIORITY
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[12px] font-medium capitalize',
        style.bg,
        style.text,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', style.dot)} />
      {priority.toLowerCase()}
    </span>
  )
}

/** Left edge colour for a table row, keyed to urgency. */
export function priorityEdge(priority: string): string {
  return (PRIORITY_STYLES[priority] ?? FALLBACK_PRIORITY).dot
}

export const STATUS_OPTIONS: { value: ReportStatus; label: string }[] = [
  'SUBMITTED',
  'UNDER_REVIEW',
  'FORWARDED_TO_GSO',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
  'RESOLVED',
  'REJECTED',
  'CLOSED'
].map((value) => ({ value: value as ReportStatus, label: STATUS_LABELS[value as ReportStatus] }))

export const PRIORITY_OPTIONS = [
  { value: 'URGENT', label: 'Urgent' },
  { value: 'HIGH', label: 'High' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'LOW', label: 'Low' }
]
