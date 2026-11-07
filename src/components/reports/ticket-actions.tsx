'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Loader2, UserPlus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { PriorityBadge } from '@/components/reports/status-pill'
import { useToast } from '@/hooks/use-toast'
import type { ReportStatus, ReportType } from '@/types/report'

// Radix Select cannot use an empty string as an item value.
const UNASSIGNED = 'UNASSIGNED'

const CATEGORY_OPTIONS = [
  { value: 'CARPENTRY', label: 'Carpentry' },
  { value: 'MASONRY', label: 'Masonry' },
  { value: 'PLUMBING', label: 'Plumbing' },
  { value: 'ELECTRICAL', label: 'Electrical' },
  { value: 'AUXILIARY', label: 'Auxiliary' }
]

const NEXT_STATUS: Partial<Record<ReportStatus, { status: ReportStatus; label: string }>> = {
  SUBMITTED: { status: 'ACKNOWLEDGED', label: 'Acknowledge' },
  UNDER_REVIEW: { status: 'ACKNOWLEDGED', label: 'Acknowledge' },
  FORWARDED_TO_GSO: { status: 'ACKNOWLEDGED', label: 'Acknowledge' },
  ACKNOWLEDGED: { status: 'IN_PROGRESS', label: 'Start work' },
  IN_PROGRESS: { status: 'RESOLVED', label: 'Mark resolved' }
}

function errorMessage(payload: unknown, fallback: string) {
  if (payload && typeof payload === 'object' && 'error' in payload) {
    const value = (payload as { error?: unknown }).error
    if (typeof value === 'string') return value
  }
  return fallback
}

/** Category picker shown where the read-only category chip sits. */
export function CategorySelect({
  report,
  onSaved
}: {
  report: ReportType
  onSaved: (category: string) => void
}) {
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  const [value, setValue] = useState(report.category ?? '')

  const handleChange = async (picked: string) => {
    if (picked === UNASSIGNED || picked === report.category) return
    const next = picked
    setValue(next)
    setSaving(true)
    try {
      const response = await fetch(`/api/reports/${report.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category: next })
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) throw new Error(errorMessage(payload, 'Could not update the category'))

      toast({
        title: 'Category set',
        description: `${report.ticketNumber} is now ${CATEGORY_OPTIONS.find((c) => c.value === next)?.label ?? next}.`
      })
      onSaved(next)
    } catch (error) {
      setValue(report.category ?? '')
      toast({
        title: 'Category not saved',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive'
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[#eef2e6] pl-3 text-[13px] text-[#3f4c3d] dark:bg-white/10 dark:text-[#ededed]">
      <span className="text-[#5c6a59] dark:text-[#a1a1a1]">Category:</span>
      <Select value={value || UNASSIGNED} onValueChange={handleChange} disabled={saving}>
        <SelectTrigger
          aria-label="Set ticket category"
          className="h-8 gap-1 rounded-lg border-0 bg-transparent px-1.5 py-1 text-[13px] font-medium text-[#1d2b1f] shadow-none focus-visible:ring-2 focus-visible:ring-[#2f6b3f]/40 dark:bg-transparent dark:text-[#ededed]"
        >
          <SelectValue placeholder="Not yet assigned" />
        </SelectTrigger>
        <SelectContent className="rounded-xl">
          <SelectItem value={UNASSIGNED} disabled>
            Not yet assigned
          </SelectItem>
          {CATEGORY_OPTIONS.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {saving ? <Loader2 className="mr-2 h-3.5 w-3.5 animate-spin text-[#6f7d6c]" /> : null}
    </div>
  )
}

/** Footer actions for GSO/Admin: advance status and assign a maintenance worker. */
export function TicketManageFooter({
  report,
  onStatusChanged,
  onAssigned
}: {
  report: ReportType
  onStatusChanged: (status: ReportStatus) => void
  onAssigned: () => void
}) {
  const { toast } = useToast()
  const [busy, setBusy] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)

  const next = NEXT_STATUS[report.status]
  const canAssign = report.status === 'ACKNOWLEDGED' || report.status === 'IN_PROGRESS'

  const advance = async () => {
    if (!next) return
    setBusy(true)
    try {
      const response = await fetch(`/api/reports/${report.id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: next.status })
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(errorMessage(payload, 'Could not update the status'))
      }
      toast({
        title: `Moved to ${next.status.replace(/_/g, ' ').toLowerCase()}`,
        description: report.ticketNumber
      })
      onStatusChanged(next.status)
    } catch (error) {
      toast({
        title: 'Status not updated',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive'
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2">
        <Button
          variant="outline"
          onClick={() => setAssignOpen(true)}
          disabled={!canAssign || busy}
          title={canAssign ? 'Assign a maintenance worker' : 'Acknowledge the ticket first'}
          className="rounded-xl"
        >
          <UserPlus className="mr-1.5 h-4 w-4" />
          Assign personnel
        </Button>
        {next ? (
          <Button
            onClick={advance}
            disabled={busy}
            className="rounded-xl bg-[#2f6b3f] text-white hover:bg-[#275a35]"
          >
            {busy ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
            {next.label}
          </Button>
        ) : null}
      </div>

      <AssignPersonnelDialog
        report={report}
        open={assignOpen}
        onOpenChange={setAssignOpen}
        onSaved={onAssigned}
      />
    </>
  )
}

interface PersonnelOption {
  id: string
  fullName: string
  position?: string | null
  specialization?: string
  status?: string
}

function toLocalInput(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

function AssignPersonnelDialog({
  report,
  open,
  onOpenChange,
  onSaved
}: {
  report: ReportType
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}) {
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)
  const [personnelId, setPersonnelId] = useState('')
  const [startTime, setStartTime] = useState(() => {
    const start = new Date()
    start.setMinutes(0, 0, 0)
    start.setHours(start.getHours() + 1)
    return toLocalInput(start)
  })
  const [endTime, setEndTime] = useState(() => {
    const end = new Date()
    end.setMinutes(0, 0, 0)
    end.setHours(end.getHours() + 3)
    return toLocalInput(end)
  })

  const { data: personnel = [], isLoading: loading } = useQuery<PersonnelOption[]>({
    queryKey: ['personnel', 'active'],
    enabled: open,
    staleTime: 30_000,
    queryFn: async () => {
      const response = await fetch('/api/personnel?status=ACTIVE', { credentials: 'include' })
      if (!response.ok) return []
      const payload = await response.json()
      return Array.isArray(payload) ? payload : payload.personnel ?? payload.data ?? []
    }
  })

  // Fall back to the first active worker until the picker is touched.
  const selectedPersonnelId = personnelId || personnel[0]?.id || ''

  const submit = async () => {
    if (!selectedPersonnelId) return
    setSaving(true)
    try {
      const response = await fetch(`/api/reports/${report.id}/assign-personnel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          personnelId: selectedPersonnelId,
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString()
        })
      })
      const payload = await response.json().catch(() => null)
      if (!response.ok) {
        throw new Error(errorMessage(payload, 'Could not assign this worker'))
      }

      toast({ title: 'Personnel assigned', description: report.ticketNumber })
      onOpenChange(false)
      onSaved()
    } catch (error) {
      toast({
        title: 'Assignment failed',
        description: error instanceof Error ? error.message : 'Please try again.',
        variant: 'destructive'
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Assign personnel</DialogTitle>
          <DialogDescription>
            {report.ticketNumber} · {report.title}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <PriorityBadge priority={report.priority} />
            <span>{report.department?.name}</span>
          </div>

          <div className="space-y-2">
            <Label htmlFor="assign-personnel">Maintenance worker</Label>
            <Select
              value={selectedPersonnelId || undefined}
              onValueChange={setPersonnelId}
              disabled={loading || personnel.length === 0}
            >
              <SelectTrigger
                id="assign-personnel"
                aria-label="Maintenance worker"
                className="h-10 w-full rounded-xl border-[#e2e4dc] dark:border-white/10"
              >
                <SelectValue placeholder={loading ? 'Loading personnel…' : 'Select a worker'} />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                {loading ? (
                  <SelectItem value="__loading" disabled>
                    Loading personnel…
                  </SelectItem>
                ) : null}
                {!loading && personnel.length === 0 ? (
                  <SelectItem value="__none" disabled>
                    No active personnel available
                  </SelectItem>
                ) : null}
                {personnel.map((person) => (
                  <SelectItem key={person.id} value={person.id}>
                    {person.fullName}
                    {person.position ? ` — ${person.position}` : ''}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="assign-start">Start</Label>
              <Input
                id="assign-start"
                type="datetime-local"
                value={startTime}
                onChange={(event) => setStartTime(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="assign-end">End</Label>
              <Input
                id="assign-end"
                type="datetime-local"
                value={endTime}
                onChange={(event) => setEndTime(event.target.value)}
              />
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            The worker cannot be double-booked — overlapping schedules are rejected.
          </p>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={saving || !selectedPersonnelId}
            className="bg-[#2f6b3f] text-white hover:bg-[#275a35]"
          >
            {saving ? <Loader2 className="mr-1.5 h-4 w-4 animate-spin" /> : null}
            Assign
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
