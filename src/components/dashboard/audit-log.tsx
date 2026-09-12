'use client'

import { useQuery } from '@tanstack/react-query'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { History, Loader2 } from 'lucide-react'

interface AuditLogEntry {
  id: string
  action: string
  details: string | null
  createdAt: string
  reportId: string | null
  reportTicket: string | null
  user: { id: string; name: string; email: string; role: string } | null
}

const ACTION_LABELS: Record<string, string> = {
  USER_CREATED: 'User Created',
  USER_DEACTIVATED: 'User Deactivated',
  USER_REACTIVATED: 'User Reactivated',
  REPORT_STATUS_CHANGED: 'Report Status Changed',
  PERSONNEL_ASSIGNED: 'Personnel Assigned',
  TASK_START: 'Task Started',
  TASK_COMPLETE: 'Task Completed',
  TASK_CANCEL: 'Task Cancelled',
  PERSONNEL_CREATED: 'Personnel Added',
  PERSONNEL_UPDATED: 'Personnel Updated',
  PERSONNEL_DELETED: 'Personnel Removed',
  DEPARTMENT_CREATED: 'Department Created'
}

export function AuditLogPanel() {
  const { data: logs = [], isLoading } = useQuery<AuditLogEntry[]>({
    queryKey: ['audit-log'],
    queryFn: async () => {
      const response = await fetch('/api/admin/audit-log', { credentials: 'include' })
      if (!response.ok) return []
      return response.json()
    }
  })

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <History className="w-5 h-5" />
          Audit Log
        </CardTitle>
        <CardDescription>Recent administrative and workflow actions across the system</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : logs.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">No activity recorded yet.</div>
        ) : (
          <div className="space-y-3">
            {logs.map((log) => (
              <div
                key={log.id}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 p-3 border rounded-lg text-sm"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="secondary">{ACTION_LABELS[log.action] || log.action}</Badge>
                    <span className="font-medium">{log.user?.name ?? 'Unknown user'}</span>
                    {log.reportTicket && (
                      <span className="text-muted-foreground">on {log.reportTicket}</span>
                    )}
                  </div>
                  {log.details && <p className="text-muted-foreground mt-1">{log.details}</p>}
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
