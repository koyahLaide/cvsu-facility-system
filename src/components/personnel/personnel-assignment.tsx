'use client'

import { useState } from 'react'
import { useSession } from 'next-auth/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { UserCog, User, Calendar, Clock, Phone, Loader2 } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { format } from 'date-fns'
import { AssignPersonnelDialog } from '@/components/personnel/assign-personnel-dialog'

type TaskStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

interface Assignment {
  id: string
  status: TaskStatus
  assignedAt: string
  completedAt: string | null
  notes: string | null
  personnel: {
    id: string
    employeeId: string
    fullName: string
    specialization: string
    position: string | null
    phone: string | null
  }
  assignedBy: { id: string; name: string }
}

interface TaskSchedule {
  id: string
  startTime: string
  endTime: string
  actualEndTime: string | null
  status: TaskStatus
}

const statusBadgeClass: Record<TaskStatus, string> = {
  SCHEDULED: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200',
  IN_PROGRESS: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
  COMPLETED: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  CANCELLED: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
}

interface PersonnelAssignmentProps {
  reportId: string
  reportTicketNumber: string
  reportTitle: string
  reportCategory: string | null
  reportStatus: string
}

export function PersonnelAssignment({
  reportId,
  reportTicketNumber,
  reportTitle,
  reportCategory,
  reportStatus
}: PersonnelAssignmentProps) {
  const { data: session } = useSession()
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const [assignDialogOpen, setAssignDialogOpen] = useState(false)
  const [dialogKey, setDialogKey] = useState(0)

  const { data, isLoading } = useQuery<{ assignment: Assignment | null; taskSchedule: TaskSchedule | null }>({
    queryKey: ['personnel-assignment', reportId],
    queryFn: async () => {
      const response = await fetch(`/api/reports/${reportId}/assign-personnel`, { credentials: 'include' })
      if (!response.ok) return { assignment: null, taskSchedule: null }
      return response.json()
    },
    enabled: !!reportId
  })

  const taskActionMutation = useMutation({
    mutationFn: async (action: 'start' | 'complete') => {
      const response = await fetch(`/api/reports/${reportId}/assign-personnel`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action })
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Failed to update task')
      return result
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personnel-assignment', reportId] })
      queryClient.invalidateQueries({ queryKey: ['personnel'] })
      queryClient.invalidateQueries({ queryKey: ['personnel-schedule'] })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      toast({ title: 'Success', description: 'Task updated successfully' })
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' })
    }
  })

  const canAssign = reportStatus === 'ACKNOWLEDGED' || reportStatus === 'IN_PROGRESS'
  const userRole = session?.user?.role as string | undefined
  const isGSOOrAdmin = userRole === 'GSO_STAFF' || userRole === 'ADMIN'

  const openAssignDialog = () => {
    setDialogKey((k) => k + 1)
    setAssignDialogOpen(true)
  }

  const assignment = data?.assignment
  const taskSchedule = data?.taskSchedule

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <UserCog className="w-4 h-4" />
          <Label>Assigned Personnel</Label>
        </div>
        {canAssign && isGSOOrAdmin && (
          <Button size="sm" variant="outline" onClick={openAssignDialog}>
            {assignment ? 'Reassign' : 'Assign Personnel'}
          </Button>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-6">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : assignment ? (
        <Card className="border-l-4 border-l-primary">
          <CardContent className="pt-4 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center shrink-0">
                <User className="w-5 h-5 text-muted-foreground" />
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium">{assignment.personnel.fullName}</span>
                  <Badge className={statusBadgeClass[assignment.status]}>{assignment.status.replace(/_/g, ' ')}</Badge>
                </div>
                <p className="text-xs text-muted-foreground">
                  {assignment.personnel.employeeId} · {assignment.personnel.specialization}
                  {assignment.personnel.position ? ` · ${assignment.personnel.position}` : ''}
                </p>
                {assignment.personnel.phone && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1">
                    <Phone className="w-3 h-3" />
                    {assignment.personnel.phone}
                  </p>
                )}
              </div>
            </div>

            {taskSchedule && (
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">Start</p>
                    <p>{format(new Date(taskSchedule.startTime), 'PPp')}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <div>
                    <p className="text-xs text-muted-foreground">End</p>
                    <p>{format(new Date(taskSchedule.endTime), 'PPp')}</p>
                  </div>
                </div>
              </div>
            )}

            {taskSchedule?.actualEndTime && (
              <p className="text-xs text-muted-foreground">
                Completed at {format(new Date(taskSchedule.actualEndTime), 'PPp')}
              </p>
            )}

            <p className="text-xs text-muted-foreground">Assigned by {assignment.assignedBy.name}</p>

            {assignment.notes && (
              <p className="text-sm bg-muted/50 rounded p-2">{assignment.notes}</p>
            )}

            {isGSOOrAdmin && (assignment.status === 'SCHEDULED' || assignment.status === 'IN_PROGRESS') && (
              <div className="flex gap-2">
                {assignment.status === 'SCHEDULED' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => taskActionMutation.mutate('start')}
                    disabled={taskActionMutation.isPending}
                  >
                    {taskActionMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Start Task'}
                  </Button>
                )}
                <Button
                  size="sm"
                  onClick={() => taskActionMutation.mutate('complete')}
                  disabled={taskActionMutation.isPending}
                >
                  {taskActionMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Mark as Completed'}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="text-center py-8 border rounded-lg border-dashed">
          <UserCog className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground mb-3">No personnel assigned yet</p>
          {canAssign && isGSOOrAdmin && (
            <Button size="sm" onClick={openAssignDialog}>Assign Personnel</Button>
          )}
        </div>
      )}

      <AssignPersonnelDialog
        key={dialogKey}
        reportId={reportId}
        reportTicketNumber={reportTicketNumber}
        reportTitle={reportTitle}
        reportCategory={reportCategory}
        open={assignDialogOpen}
        onOpenChange={setAssignDialogOpen}
      />
    </div>
  )
}
