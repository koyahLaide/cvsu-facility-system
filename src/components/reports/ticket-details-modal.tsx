'use client'

import type { ReactNode } from 'react'
import {
  AlertTriangle,
  Building2,
  Calendar,
  CalendarClock,
  Clock,
  Download,
  Eye,
  FileText,
  ImageIcon,
  MapPin,
  MessageSquare,
  Ticket,
  User,
  Wrench,
  X
} from 'lucide-react'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { StatusPill, statusLabel } from '@/components/reports/status-pill'
import { cn } from '@/lib/utils'
import { documentDownloadUrl, documentFileName } from '@/lib/file-name'
import type { ReportType } from '@/types/report'

function locationText(report: ReportType): string {
  const parts = [report.building, report.floor, report.room, report.specificLocation].filter(Boolean)
  return parts.length > 0 ? parts.join(', ') : 'Not specified'
}

function scheduleText(startTime: string | Date, endTime: string | Date): string {
  const start = new Date(startTime)
  const end = new Date(endTime)
  const date = start.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
  const time = (value: Date) =>
    value.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })

  if (start.toDateString() === end.toDateString()) {
    return `${date} · ${time(start)} – ${time(end)}`
  }

  return `${date} ${time(start)} – ${end.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  })}, ${time(end)}`
}

function taskStatusLabel(status: string): string {
  switch (status) {
    case 'IN_PROGRESS':
      return 'In progress'
    case 'COMPLETED':
      return 'Completed'
    case 'CANCELLED':
      return 'Cancelled'
    default:
      return 'Scheduled'
  }
}

function submittedText(value: string | Date): string {
  return new Date(value).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit'
  })
}

function Field({
  icon: Icon,
  label,
  children
}: {
  icon: typeof MapPin
  label: string
  children: ReactNode
}) {
  return (
    <div className="flex gap-3 border-t border-[#eceee6] px-1 py-3 first:border-t-0 dark:border-white/10 sm:odd:pr-6">
      <Icon className="mt-0.5 h-4 w-4 shrink-0 text-[#6f7d6c] dark:text-[#8f8f8f]" />
      <div className="min-w-0">
        <p className="text-[12.5px] font-medium text-[#5c6a59] dark:text-[#a1a1a1]">{label}</p>
        <div className="mt-0.5 text-[13.5px] leading-snug text-[#1d2b1f] dark:text-[#ededed]">{children}</div>
      </div>
    </div>
  )
}

interface TicketDetailsModalProps {
  report: ReportType | null
  open: boolean
  onOpenChange: (open: boolean) => void
  actions?: ReactNode
  /** Replaces the read-only category chip (GSO and Admin can set it). */
  categoryControl?: ReactNode
}

export function TicketDetailsModal({
  report,
  open,
  onOpenChange,
  actions,
  categoryControl
}: TicketDetailsModalProps) {
  const history = report?.statusHistory ?? []
  const comments = report?.comments ?? []
  const assignment = report?.personnelAssignments?.[0]
  const schedule =
    report?.taskSchedules?.find(
      (entry) => entry.status === 'SCHEDULED' || entry.status === 'IN_PROGRESS'
    ) ?? report?.taskSchedules?.[0]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="flex max-h-[92vh] w-[calc(100%-1.5rem)] max-w-[680px] flex-col gap-0 overflow-hidden rounded-2xl border-0 bg-[#fbfbf8] p-0 shadow-2xl dark:bg-[#262626]"
      >
        <DialogTitle className="sr-only">Ticket details</DialogTitle>
        <DialogDescription className="sr-only">
          Full details of the selected maintenance report.
        </DialogDescription>

        {/* Branded header, as in the reference: the chrome itself is part of the ticket. */}
        <div className="flex shrink-0 items-center gap-2.5 bg-[#2f4a34] px-5 py-3.5 text-white">
          <Ticket className="h-[18px] w-[18px] text-[#cfe3c2]" />
          <span className="text-[15px] font-semibold">Ticket Details</span>
          <DialogClose
            className="ml-auto rounded-md p-1 text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/50"
            aria-label="Close ticket details"
          >
            <X className="h-5 w-5" />
          </DialogClose>
        </div>

        {report ? (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-[#eef0e6] px-3 py-1 font-mono text-[12.5px] font-medium text-[#3f4c3d] dark:bg-white/10 dark:text-[#d7e0d4]">
                  {report.ticketNumber}
                </span>
                <StatusPill status={report.status} />
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-medium capitalize',
                    report.priority === 'HIGH'
                      ? 'bg-[#fbe4e2] text-[#a1342f] dark:bg-[#3a1c1c] dark:text-[#f0a7a2]'
                      : report.priority === 'LOW'
                        ? 'bg-[#e6f2e2] text-[#2c6b3d] dark:bg-[#16351f] dark:text-[#8ed49b]'
                        : 'bg-[#fbf1dd] text-[#8a6216] dark:bg-[#33290f] dark:text-[#e8c47a]'
                  )}
                >
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      report.priority === 'HIGH'
                        ? 'bg-[#d5433a]'
                        : report.priority === 'LOW'
                          ? 'bg-[#4b9b5e]'
                          : 'bg-[#e0a12f]'
                    )}
                  />
                  {report.priority.toLowerCase()}
                </span>
              </div>

              <h2 className="mt-4 flex items-start gap-2 text-[22px] font-bold leading-tight text-[#1b2a1f] dark:text-[#ededed]">
                <AlertTriangle className="mt-1 h-5 w-5 shrink-0 text-[#c9a227]" />
                {report.title}
              </h2>

              {categoryControl ?? (
                <div className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#eef2e6] px-3 py-1.5 text-[13px] text-[#3f4c3d] dark:bg-white/10 dark:text-[#d7e0d4]">
                  <Building2 className="h-3.5 w-3.5 text-[#6f7d6c]" />
                  <span className="text-[#5c6a59] dark:text-[#a1a1a1]">Category:</span>
                  <span className="font-medium">{report.category ?? 'Not yet assigned'}</span>
                </div>
              )}

              <div className="mt-4 rounded-xl bg-[#eef2e6] px-4 py-3.5 dark:bg-white/5">
                <p className="flex items-center gap-2 text-[13px] font-semibold text-[#3f4c3d] dark:text-[#d4d4d4]">
                  <FileText className="h-4 w-4 text-[#5c8a52]" />
                  Description
                </p>
                <p className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed text-[#384634] dark:text-[#d4d4d4]">
                  {report.description}
                </p>
              </div>

              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2">
                <Field icon={Building2} label="Requesting Office">
                  {report.department?.name ?? '—'}
                </Field>
                <Field icon={MapPin} label="Location">
                  {locationText(report)}
                </Field>
                <Field icon={User} label="Requested by">
                  {report.isAnonymous ? 'Anonymous' : report.reporter?.name ?? '—'}
                </Field>
                <Field icon={Calendar} label="Submitted on">
                  {submittedText(report.createdAt)}
                </Field>
                <Field icon={Wrench} label="Assigned personnel">
                  {assignment ? (
                    <>
                      {assignment.personnel.fullName}
                      <span className="mt-0.5 block text-[12px] text-[#6f7d6c] dark:text-[#8f8f8f]">
                        {assignment.personnel.position ??
                          (assignment.personnel.specialization ?? 'General')
                            .toString()
                            .replace(/_/g, ' ')
                            .toLowerCase()}
                        {assignment.status !== 'SCHEDULED'
                          ? ` · ${taskStatusLabel(assignment.status)}`
                          : ''}
                      </span>
                    </>
                  ) : (
                    <span className="text-[#6f7d6c] dark:text-[#8f8f8f]">Not yet assigned</span>
                  )}
                </Field>
                <Field icon={CalendarClock} label="Scheduled fix">
                  {schedule ? (
                    <>
                      {scheduleText(schedule.startTime, schedule.endTime)}
                      <span className="mt-0.5 block text-[12px] text-[#6f7d6c] dark:text-[#8f8f8f]">
                        {schedule.status === 'IN_PROGRESS'
                          ? 'Work in progress'
                          : taskStatusLabel(schedule.status)}
                      </span>
                    </>
                  ) : (
                    <span className="text-[#6f7d6c] dark:text-[#8f8f8f]">Not yet scheduled</span>
                  )}
                </Field>
              </div>

              <div className="mt-4">
                <p className="flex items-center gap-2 text-[13px] font-semibold text-[#3f4c3d] dark:text-[#d4d4d4]">
                  <FileText className="h-4 w-4 text-[#5c8a52]" />
                  Supporting Document
                </p>
                {report.documentUrl ? (
                  <div className="mt-2 overflow-hidden rounded-lg border border-[#e2e5d9] bg-white dark:border-white/10 dark:bg-white/5">
                    <p
                      className="flex items-center gap-2 border-b border-[#eef0e8] px-3 py-2 text-[13px] font-medium text-[#3f4c3d] dark:border-white/10 dark:text-[#d4d4d4]"
                      title={documentFileName(report.documentUrl)}
                    >
                      <FileText className="h-4 w-4 shrink-0 text-[#2b5f9c] dark:text-[#9ac4f0]" />
                      <span className="truncate">{documentFileName(report.documentUrl)}</span>
                    </p>
                    {/* Opening in a tab previews a PDF in the browser's viewer;
                        the download link asks the file route for an attachment. */}
                    <div className="flex divide-x divide-[#eef0e8] dark:divide-white/10">
                      <a
                        href={report.documentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="flex flex-1 items-center justify-center gap-1.5 px-3 py-2 text-[13px] font-medium text-[#2b5f9c] transition-colors hover:bg-[#f7f9f2] dark:text-[#9ac4f0] dark:hover:bg-white/10"
                      >
                        <Eye className="h-4 w-4" /> View
                      </a>
                      <a
                        href={documentDownloadUrl(report.documentUrl)}
                        className="flex flex-1 items-center justify-center gap-1.5 px-3 py-2 text-[13px] font-medium text-[#2b5f9c] transition-colors hover:bg-[#f7f9f2] dark:text-[#9ac4f0] dark:hover:bg-white/10"
                      >
                        <Download className="h-4 w-4" /> Download
                      </a>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 rounded-lg border border-dashed border-[#e2e5d9] px-3 py-2.5 text-[13px] text-[#8b948a] dark:border-white/10">
                    No document attached
                  </p>
                )}
              </div>

              {report.images && report.images.length > 0 ? (
                <div className="mt-4">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-[#3f4c3d] dark:text-[#d4d4d4]">
                    <ImageIcon className="h-4 w-4 text-[#5c8a52]" />
                    Photos ({report.images.length})
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {report.images.map((image) => (
                      <a
                        key={image.id}
                        href={image.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block h-24 w-24 overflow-hidden rounded-lg border border-[#e2e5d9] bg-white transition-transform hover:-translate-y-0.5 motion-reduce:transform-none dark:border-white/10"
                      >
                        <img
                          src={image.url}
                          alt={image.caption ?? `Photo for ${report.ticketNumber}`}
                          className="h-full w-full object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              ) : null}

              {comments.length > 0 ? (
                <div className="mt-5">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-[#3f4c3d] dark:text-[#d4d4d4]">
                    <MessageSquare className="h-4 w-4 text-[#5c8a52]" />
                    Comments ({comments.length})
                  </p>
                  <ul className="mt-2 space-y-2">
                    {comments.map((comment) => (
                      <li
                        key={comment.id}
                        className="rounded-lg bg-white px-3 py-2.5 text-[13px] shadow-sm dark:bg-white/5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[#1d2b1f] dark:text-[#ededed]">
                            {comment.author?.name ?? 'System'}
                          </span>
                          <span className="text-[11.5px] text-[#8b948a]">
                            {new Date(comment.createdAt).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit'
                            })}
                          </span>
                        </div>
                        <p className="mt-1 text-[#48553f] dark:text-[#b3b3b3]">{comment.content}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {history.length > 0 ? (
                <div className="mt-5">
                  <p className="flex items-center gap-2 text-[13px] font-semibold text-[#3f4c3d] dark:text-[#d4d4d4]">
                    <Clock className="h-4 w-4 text-[#5c8a52]" />
                    Status history
                  </p>
                  <ol className="mt-2 space-y-2 border-l border-[#e2e5d9] pl-3 dark:border-white/10">
                    {history.map((entry) => (
                      <li key={entry.id} className="relative text-[13px]">
                        <span className="absolute -left-[17px] top-1.5 h-2 w-2 rounded-full bg-[#7fae74]" />
                        <span className="font-medium capitalize text-[#1d2b1f] dark:text-[#ededed]">
                          {statusLabel(entry.status)}
                        </span>
                        <span className="text-[#8b948a]">
                          {' · '}
                          {new Date(entry.createdAt).toLocaleString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: '2-digit'
                          })}
                          {entry.changedBy?.name ? ` · ${entry.changedBy.name}` : ''}
                        </span>
                        {entry.notes ? (
                          <p className="text-[#5c6a59] dark:text-[#a1a1a1]">{entry.notes}</p>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                </div>
              ) : null}
            </div>

            {actions ? (
              <div className="flex shrink-0 flex-col gap-2 border-t border-[#e7e8e1] bg-white/70 px-5 py-3.5 dark:border-white/10 dark:bg-white/5">
                {actions}
              </div>
            ) : null}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
