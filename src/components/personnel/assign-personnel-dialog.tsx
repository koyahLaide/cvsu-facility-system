'use client'

import { useState } from 'react'
import { useSession } from 'next-auth/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Loader2, UserCog, Clock, AlertTriangle } from 'lucide-react'
import { useToast } from '@/hooks/use-toast'
import { format } from 'date-fns'
import { SPECIALIZATION_META, getCategoryMeta } from '@/lib/report-meta'

type Specialization = 'CARPENTRY' | 'MASONRY' | 'PLUMBING' | 'ELECTRICAL' | 'AUXILIARY' | 'GENERAL'

interface Task {
  startTime: string
  endTime: string
  report: { id: string; ticketNumber: string; title: string }
}

interface Personnel {
  id: string
  employeeId: string
  fullName: string
  specialization: Specialization
  position: string | null
  currentTask: Task | null
  overdueTask: Task | null
  upcomingTask: Task | null
  isAvailable: boolean
}

const specializationLabels: Record<Specialization, string> = Object.fromEntries(
  Object.entries(SPECIALIZATION_META).map(([key, meta]) => [key, meta.label])
) as Record<Specialization, string>

const toInputDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const toInputTime = (d: Date) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

// Next half hour from now, two hours long. The old 08:00–10:00 default made
// GSO create already-expired tasks whenever they assigned after 10 AM — those
// can never show as "On Task" in the personnel list, only as Overdue.
function nextScheduleSlot(): { start: Date; end: Date } {
  const start = new Date()
  start.setMinutes(Math.ceil((start.getMinutes() + 1) / 30) * 30, 0, 0)
  return { start, end: new Date(start.getTime() + 2 * 60 * 60 * 1000) }
}

interface AssignPersonnelDialogProps {
  reportId: string
  reportTicketNumber: string
  reportTitle: string
  reportCategory: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function AssignPersonnelDialog({
  reportId,
  reportTicketNumber,
  reportTitle,
  reportCategory,
  open,
  onOpenChange
}: AssignPersonnelDialogProps) {
  const { data: session } = useSession()
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const today = toInputDate(new Date())

  const [selectedPersonnelId, setSelectedPersonnelId] = useState<string>('')
  const [slot] = useState(() => nextScheduleSlot())
  const [startDate, setStartDate] = useState(() => toInputDate(slot.start))
  const [startTime, setStartTime] = useState(() => toInputTime(slot.start))
  const [endDate, setEndDate] = useState(() => toInputDate(slot.end))
  const [endTime, setEndTime] = useState(() => toInputTime(slot.end))
  const [notes, setNotes] = useState('')

  const { data, isLoading } = useQuery<{ personnel: Personnel[] }>({
    queryKey: ['personnel', 'active'],
    queryFn: async () => {
      const response = await fetch('/api/personnel?status=ACTIVE', { credentials: 'include' })
      if (!response.ok) return { personnel: [] }
      return response.json()
    },
    enabled: open && !!session?.user
  })

  const personnel = (data?.personnel || []).slice().sort((a, b) => {
    if (a.isAvailable !== b.isAvailable) return a.isAvailable ? -1 : 1
    const aMatch = reportCategory && a.specialization === reportCategory
    const bMatch = reportCategory && b.specialization === reportCategory
    if (aMatch !== bMatch) return aMatch ? -1 : 1
    return a.fullName.localeCompare(b.fullName)
  })

  const assignMutation = useMutation({
    mutationFn: async () => {
      const startISO = new Date(`${startDate}T${startTime}`).toISOString()
      const endISO = new Date(`${endDate}T${endTime}`).toISOString()
      const response = await fetch(`/api/reports/${reportId}/assign-personnel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          personnelId: selectedPersonnelId,
          startTime: startISO,
          endTime: endISO,
          notes: notes || undefined
        })
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.details || result.error || 'Failed to assign personnel')
      return result
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personnel-assignment', reportId] })
      queryClient.invalidateQueries({ queryKey: ['personnel'] })
      queryClient.invalidateQueries({ queryKey: ['personnel-schedule'] })
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      toast({ title: 'Success', description: 'Personnel assigned successfully' })
      onOpenChange(false)
    },
    onError: (error: Error) => {
      toast({ title: 'Error', description: error.message, variant: 'destructive' })
    }
  })

  const selectedPersonnel = personnel.find((p) => p.id === selectedPersonnelId)
  const startDateTime = new Date(`${startDate}T${startTime}`)
  const endDateTime = new Date(`${endDate}T${endTime}`)
  const canConfirm = !!selectedPersonnelId && !!startDate && !!endDate && !!startTime && !!endTime

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserCog className="w-5 h-5" />
            Assign Personnel
          </DialogTitle>
          <DialogDescription>Select a worker and schedule their task for this report.</DialogDescription>
        </DialogHeader>

        {/* Report info */}
        <div className="p-3 bg-muted/50 rounded-lg space-y-1 text-sm">
          <div className="flex items-center gap-2">
            <span className="font-mono text-muted-foreground">{reportTicketNumber}</span>
            {reportCategory && (
              <Badge variant="outline" className="flex items-center gap-1.5">
                {(() => {
                  const CategoryIcon = getCategoryMeta(reportCategory).icon
                  return <CategoryIcon className="w-3.5 h-3.5" />
                })()}
                {getCategoryMeta(reportCategory).label}
              </Badge>
            )}
          </div>
          <p className="font-medium">{reportTitle}</p>
        </div>

        {/* Personnel selection */}
        <div className="space-y-2">
          <Label>Select Personnel</Label>
          {isLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
            </div>
          ) : personnel.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No active personnel available</p>
          ) : (
            <RadioGroup value={selectedPersonnelId} onValueChange={setSelectedPersonnelId} className="gap-2">
              {personnel.map((p) => {
                const isMatch = reportCategory && p.specialization === reportCategory
                return (
                  <label
                    key={p.id}
                    htmlFor={`personnel-${p.id}`}
                    className={`flex items-start gap-3 p-3 border rounded-lg cursor-pointer hover:bg-muted/50 ${!p.isAvailable ? 'opacity-60' : ''}`}
                  >
                    <RadioGroupItem value={p.id} id={`personnel-${p.id}`} disabled={!p.isAvailable} className="mt-1" />
                    <div className="flex-1 space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium">{p.fullName}</span>
                        {isMatch && (
                          <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Match</Badge>
                        )}
                        {p.isAvailable ? (
                          <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">Available</Badge>
                        ) : (
                          <Badge className="bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200">Unavailable</Badge>
                        )}
                        {p.currentTask && (
                          <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                            Busy until {format(new Date(p.currentTask.endTime), 'p')}
                          </Badge>
                        )}
                        {!p.currentTask && p.overdueTask && (
                          <Badge className="bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200">
                            Past due since {format(new Date(p.overdueTask.endTime), 'p')}
                          </Badge>
                        )}
                        {!p.currentTask && p.upcomingTask && (
                          <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200">
                            Next task at {format(new Date(p.upcomingTask.startTime), 'PP p')}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {specializationLabels[p.specialization]} · {p.employeeId}
                        {p.position ? ` · ${p.position}` : ''}
                      </p>
                    </div>
                  </label>
                )
              })}
            </RadioGroup>
          )}
        </div>

        {/* Schedule */}
        <div className="p-4 bg-muted/50 rounded-lg space-y-3">
          <Label className="flex items-center gap-2">
            <Clock className="w-4 h-4" />
            Schedule
          </Label>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="startDate" className="text-xs text-muted-foreground">Start Date</Label>
              <Input id="startDate" type="date" min={today} value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="startTime" className="text-xs text-muted-foreground">Start Time</Label>
              <Input id="startTime" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="endDate" className="text-xs text-muted-foreground">End Date</Label>
              <Input id="endDate" type="date" min={today} value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="endTime" className="text-xs text-muted-foreground">End Time</Label>
              <Input id="endTime" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
            </div>
          </div>
        </div>

        {canConfirm && endDateTime.getTime() < Date.now() && (
          <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 rounded-lg text-sm flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
            <span>
              This time slot has already passed — the task will show as <strong>Overdue</strong> in
              the personnel list instead of <strong>On Task</strong>.
            </span>
          </div>
        )}

        {selectedPersonnel && canConfirm && (
          <div className="p-3 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded-lg text-sm">
            <strong>{selectedPersonnel.fullName}</strong> will be assigned to <strong>{reportTicketNumber}</strong> from{' '}
            {format(startDateTime, 'PPp')} to {format(endDateTime, 'PPp')}. They will be unavailable for other tasks
            during this time.
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="assign-notes">Notes (Optional)</Label>
          <Textarea
            id="assign-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Any additional instructions..."
            className="min-h-16"
          />
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            onClick={() => assignMutation.mutate()}
            disabled={!canConfirm || assignMutation.isPending}
          >
            {assignMutation.isPending ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Assigning...</>
            ) : 'Confirm Assignment'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
