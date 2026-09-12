'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import {
  Popover,
  PopoverContent,
  PopoverTrigger
} from '@/components/ui/popover'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Bell, Check, Loader2 } from 'lucide-react'
import { formatDistanceToNow } from 'date-fns'
import { ReportDetail } from '@/components/reports/report-detail'
import { ReportType } from '@/types/report'

export function NotificationBell() {
  const [open, setOpen] = useState(false)
  const [openReportId, setOpenReportId] = useState<string | null>(null)
  const queryClient = useQueryClient()

  const { data: openReport } = useQuery<ReportType>({
    queryKey: ['reports', openReportId],
    queryFn: async () => {
      const response = await fetch(`/api/reports/${openReportId}`, { credentials: 'include' })
      if (!response.ok) throw new Error('Failed to load report')
      return response.json()
    },
    enabled: !!openReportId
  })

  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      const response = await fetch('/api/notifications', { credentials: 'include' })
      if (!response.ok) return { notifications: [], unreadCount: 0 }
      return response.json()
    },
    refetchInterval: 30000 // Refetch every 30 seconds
  })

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

  const notifications = data?.notifications || []
  const unreadCount = data?.unreadCount || 0

  return (
    <>
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="relative">
          <Bell className="w-5 h-5" />
          {unreadCount > 0 && (
            <Badge 
              variant="destructive" 
              className="absolute -top-1 -right-1 h-5 w-5 flex items-center justify-center p-0 text-xs"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between p-4 border-b">
          <h4 className="font-semibold">Notifications</h4>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => markReadMutation.mutate({ markAllRead: true })}
            >
              <Check className="w-4 h-4 mr-1" />
              Mark all read
            </Button>
          )}
        </div>
        
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
          </div>
        ) : notifications.length === 0 ? (
          <div className="py-8 text-center text-muted-foreground">
            No notifications
          </div>
        ) : (
          <ScrollArea className="h-80">
            <div className="divide-y">
              {notifications.slice(0, 10).map((notification: {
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
                  status: string
                }
              }) => (
                <div
                  key={notification.id}
                  className={`p-4 cursor-pointer hover:bg-muted transition-colors ${
                    !notification.isRead ? 'bg-muted/50' : ''
                  }`}
                  onClick={() => {
                    if (!notification.isRead) {
                      markReadMutation.mutate({ notificationId: notification.id })
                    }
                    if (notification.report) {
                      setOpenReportId(notification.report.id)
                      setOpen(false)
                    }
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-sm">{notification.title}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        {notification.message}
                      </p>
                      {notification.report && (
                        <p className="text-xs text-primary mt-1">
                          {notification.report.ticketNumber}
                        </p>
                      )}
                    </div>
                    {!notification.isRead && (
                      <div className="w-2 h-2 bg-primary rounded-full mt-1" />
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                  </p>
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
