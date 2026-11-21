'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Bell,
  Check,
  Loader2,
  FileText,
  RefreshCw,
  UserCheck,
  MessageSquare,
  AlertTriangle
} from 'lucide-react'
import { ReportDetail } from '@/components/reports/report-detail'
import { StatusPill } from '@/components/reports/status-pill'
import { ReportType, ReportStatus } from '@/types/report'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'

interface NotificationItem {
  id: string
  title: string
  message: string
  type: string
  isRead: boolean
  createdAt: string
  report?: {
    id: string
    ticketNumber: string
    title: string
    status: ReportStatus
  } | null
}

// One icon per kind of event, badge-overlaid on the avatar the way a social
// feed marks *what happened* (new report, status change, assignment, comment,
// stalled ticket) instead of every entry looking identical.
const TYPE_META: Record<
  string,
  { icon: typeof FileText; avatar: string; badge: string }
> = {
  NEW_REPORT: {
    icon: FileText,
    avatar: 'bg-[#e6f2e2] text-[#2c6b3d] dark:bg-[#16351f] dark:text-[#8ed49b]',
    badge: 'bg-[#2f6b3f]'
  },
  REPORT_UPDATE: {
    icon: RefreshCw,
    avatar: 'bg-[#e2edfb] text-[#2b5f9c] dark:bg-[#17293f] dark:text-[#9ac4f0]',
    badge: 'bg-[#2b5f9c]'
  },
  ASSIGNMENT: {
    icon: UserCheck,
    avatar: 'bg-[#fbf1dd] text-[#8a6216] dark:bg-[#33290f] dark:text-[#e8c47a]',
    badge: 'bg-[#a97c1c]'
  },
  COMMENT: {
    icon: MessageSquare,
    avatar: 'bg-[#eae7fb] text-[#5b46b3] dark:bg-[#271f4a] dark:text-[#c0b6f5]',
    badge: 'bg-[#5b46b3]'
  },
  STALE: {
    icon: AlertTriangle,
    avatar: 'bg-[#fbe4e4] text-[#a1342f] dark:bg-[#3a1c1c] dark:text-[#f0a7a2]',
    badge: 'bg-[#a1342f]'
  }
}

function metaFor(type: string) {
  if (type.startsWith('STALE')) return TYPE_META.STALE
  return TYPE_META[type] ?? TYPE_META.REPORT_UPDATE
}

const REMINDER_TOAST_KEY = 'stale-reminder-toast'

/** Compact age ("5h") like a feed timestamp, not "5 hours ago". */
function shortAgo(iso: string) {
  const minutes = Math.floor((Date.now() - new Date(iso).getTime()) / 60_000)
  if (minutes < 1) return 'now'
  if (minutes < 60) return `${minutes}m`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours}h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days}d`
  return `${Math.floor(days / 7)}w`
}

function isSameDay(iso: string) {
  const date = new Date(iso)
  const today = new Date()
  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  )
}

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [tab, setTab] = useState<'all' | 'unread'>('all')
  const [openReportId, setOpenReportId] = useState<string | null>(null)
  const queryClient = useQueryClient()

  // Signature of the stalled-report reminders already announced, kept for the
  // browser session: the pop-up fires once per set instead of on every poll,
  // and a newly stalled report produces a new signature and pops up again.
  const announcedReminders = useRef<string | null>(null)

  const { data: openReport } = useQuery<ReportType>({
    queryKey: ['reports', openReportId],
    queryFn: async () => {
      const response = await fetch(`/api/reports/${openReportId}`, { credentials: 'include' })
      if (!response.ok) throw new Error('Failed to load report')
      return response.json()
    },
    enabled: !!openReportId
  })

  const { data, isLoading } = useQuery<{
    notifications: NotificationItem[]
    unreadCount: number
  }>({
    queryKey: ['notifications'],
    queryFn: async () => {
      const response = await fetch('/api/notifications', { credentials: 'include' })
      if (!response.ok) return { notifications: [], unreadCount: 0 }
      return response.json()
    },
    refetchInterval: 30000, // Refetch every 30 seconds
    // Without this the poll pauses whenever the tab is not focused, so a GSO
    // who leaves the dashboard open in another window would never be told a
    // report has gone stale.
    refetchIntervalInBackground: true
  })

  const notifications = data?.notifications ?? []
  const unreadCount = data?.unreadCount ?? 0

  useEffect(() => {
    if (!data) return
    const reminders = data.notifications
      .filter((notification) => notification.type.startsWith('STALE') && !notification.isRead)
      // The reminder that has gone unread longest is the one the pop-up names,
      // rather than whichever stalled report happened to be reported latest.
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())

    if (reminders.length === 0) return

    const signature = reminders
      .map((notification) => notification.id)
      .sort()
      .join(',')

    if (announcedReminders.current === null) {
      try {
        announcedReminders.current = sessionStorage.getItem(REMINDER_TOAST_KEY)
      } catch {
        announcedReminders.current = ''
      }
    }
    if (announcedReminders.current === signature) return

    announcedReminders.current = signature
    try {
      sessionStorage.setItem(REMINDER_TOAST_KEY, signature)
    } catch {
      // Private mode without storage: the pop-up still shows, it may just
      // repeat after a reload.
    }

    toast.message(
      reminders.length === 1
        ? reminders[0].title
        : `${reminders.length} reports have stopped moving`,
      {
        description: reminders[0].message,
        duration: 12000
      }
    )
  }, [data])

  const markReadMutation = useMutation({
    mutationFn: async ({ notificationId, markAllRead }: { notificationId?: string; markAllRead?: boolean }) => {
      const response = await fetch('/api/notifications', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ notificationId, markAllRead })
      })
      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] })
    }
  })

  // "New" is unread, then today's read items, then everything older — the
  // grouping that makes one status change distinguishable from the noise.
  const groups = useMemo(() => {
    const visible =
      tab === 'unread'
        ? notifications.filter((notification) => !notification.isRead)
        : notifications

    if (tab === 'unread') {
      return [{ label: 'Unread', items: visible }]
    }

    return [
      { label: 'New', items: visible.filter((notification) => !notification.isRead) },
      {
        label: 'Today',
        items: visible.filter(
          (notification) => notification.isRead && isSameDay(notification.createdAt)
        )
      },
      {
        label: 'Earlier',
        items: visible.filter(
          (notification) => notification.isRead && !isSameDay(notification.createdAt)
        )
      }
    ].filter((group) => group.items.length > 0)
  }, [notifications, tab])

  const visibleCount = tab === 'unread'
    ? notifications.filter((notification) => !notification.isRead).length
    : notifications.length

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="ghost" size="icon" className="relative" aria-label="Notifications">
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[#d5433a] px-1 text-[10px] font-semibold leading-none text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </Button>
        </PopoverTrigger>

        <PopoverContent align="end" className="w-[22.5rem] overflow-hidden p-0">
          <div className="flex items-center justify-between px-4 pt-3 pb-1">
            <h4 className="text-xl font-bold tracking-tight">Notifications</h4>
            {unreadCount > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs font-medium text-[#2f6b3f] hover:text-[#2f6b3f] dark:text-[#8ed49b]"
                onClick={() => markReadMutation.mutate({ markAllRead: true })}
              >
                <Check className="mr-1 h-3.5 w-3.5" />
                Mark all read
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2 px-4 pb-2 pt-1">
            {(['all', 'unread'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setTab(option)}
                className={cn(
                  'rounded-full px-3.5 py-1.5 text-sm font-medium capitalize transition-colors',
                  tab === option
                    ? 'bg-[#2f6b3f] text-white'
                    : 'bg-muted text-muted-foreground hover:bg-muted/70'
                )}
              >
                {option}
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="flex justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : visibleCount === 0 ? (
            <div className="px-6 py-10 text-center">
              <Bell className="mx-auto mb-2 h-8 w-8 text-muted-foreground/50" />
              <p className="text-sm text-muted-foreground">
                {tab === 'unread' ? 'Nothing unread' : 'No notifications yet'}
              </p>
            </div>
          ) : (
            <ScrollArea className="h-[26rem]">
              <div className="pb-2">
                {groups.map((group) => (
                  <div key={group.label}>
                    <p className="px-4 pb-1 pt-3 text-[13px] font-semibold text-foreground/80">
                      {group.label}
                    </p>
                    {group.items.map((notification) => {
                      const meta = metaFor(notification.type)
                      const Icon = meta.icon

                      return (
                        <button
                          key={notification.id}
                          type="button"
                          onClick={() => {
                            if (!notification.isRead) {
                              markReadMutation.mutate({ notificationId: notification.id })
                            }
                            if (notification.report) {
                              setOpenReportId(notification.report.id)
                              setOpen(false)
                            }
                          }}
                          className={cn(
                            'flex w-full gap-3 px-4 py-2.5 text-left transition-colors hover:bg-muted/60',
                            !notification.isRead && 'bg-muted/30'
                          )}
                        >
                          <div
                            className={cn(
                              'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                              meta.avatar
                            )}
                          >
                            <Icon className="h-4 w-4" />
                            <span
                              className={cn(
                                'absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full text-white ring-2 ring-background',
                                meta.badge
                              )}
                            >
                              <Icon className="h-2.5 w-2.5" />
                            </span>
                          </div>

                          <div className="min-w-0 flex-1">
                            <p
                              className={cn(
                                'text-sm leading-snug',
                                notification.isRead ? 'font-normal' : 'font-semibold'
                              )}
                            >
                              {notification.title}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                              {notification.message}
                            </p>
                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                              {notification.report && (
                                <StatusPill
                                  status={notification.report.status}
                                  className="px-2 py-0.5 text-[10px]"
                                />
                              )}
                              <span className="text-[11px] text-muted-foreground">
                                {shortAgo(notification.createdAt)}
                              </span>
                            </div>
                          </div>

                          {!notification.isRead && (
                            <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-[#1877f2]" />
                          )}
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </PopoverContent>
      </Popover>

      <ReportDetail
        report={openReport ?? null}
        open={!!openReportId}
        onOpenChange={(nextOpen) => !nextOpen && setOpenReportId(null)}
      />
    </>
  )
}
