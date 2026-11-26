'use client'

import { useEffect, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { PersonnelScheduleCalendar } from '@/components/personnel/personnel-schedule-calendar'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from '@/components/ui/table'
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import {
  UserCog,
  Search,
  Plus,
  Loader2,
  MoreHorizontal,
  Pencil,
  Trash2,
  Phone,
  Mail,
  Eye,
  EyeOff,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  List,
  CalendarDays
} from 'lucide-react'
import { toast } from 'sonner'
import { format } from 'date-fns'
import { SPECIALIZATION_META } from '@/lib/report-meta'

type Specialization = 'CARPENTRY' | 'MASONRY' | 'PLUMBING' | 'ELECTRICAL' | 'AUXILIARY' | 'GENERAL'
type PersonnelStatus = 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE'

interface Task {
  startTime: string
  endTime: string
  report: { id: string; ticketNumber: string; title: string }
}

interface Personnel {
  id: string
  employeeId: string
  fullName: string
  firstName: string
  lastName: string
  specialization: Specialization
  status: PersonnelStatus
  phone: string | null
  email: string | null
  position: string | null
  currentTask: Task | null
  overdueTask: Task | null
  upcomingTask: Task | null
  isAvailable: boolean
}

interface RosterResponse {
  personnel: Personnel[]
  summary?: { total: number; availableNow: number; onTask: number; onLeave: number }
  pagination?: { page: number; limit: number; total: number; totalPages: number }
}

const specializationLabels: Record<Specialization, string> = Object.fromEntries(
  Object.entries(SPECIALIZATION_META).map(([key, meta]) => [key, meta.label])
) as Record<Specialization, string>

const statusBadgeClass: Record<PersonnelStatus, string> = {
  ACTIVE: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
  ON_LEAVE: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
  INACTIVE: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
}

const statusLabels: Record<PersonnelStatus, string> = {
  ACTIVE: 'Active',
  ON_LEAVE: 'On Leave',
  INACTIVE: 'Inactive'
}

// Rows per page of the roster; the API caps this at 100.
const PAGE_SIZE = 10

// Contact details are personal data, so they stay masked until someone asks to
// see them. Everyone who can reach this roster (admin and GSO staff alike) gets
// the same eye toggle — the admin could already read them in the edit dialog,
// which left GSO staff with no way at all to call a worker on site.
function maskPhone(phone: string) {
  const digits = phone.replace(/\D/g, '')
  return digits.length >= 4 ? `•••• ••• ${digits.slice(-4)}` : '•••• ••••'
}

function maskEmail(email: string) {
  const [local, domain] = email.split('@')
  if (!domain) return '••••••'
  return `${local.slice(0, 2)}•••@${domain}`
}

function ContactCell({ personnel }: { personnel: Personnel }) {
  const [visible, setVisible] = useState(false)
  const hasContact = Boolean(personnel.phone || personnel.email)

  return (
    <div className="flex items-start gap-1">
      <div className="min-w-0 space-y-0.5 text-xs">
        {personnel.phone && (
          <div className="flex items-center gap-1.5">
            <Phone className="h-3 w-3 shrink-0 text-muted-foreground" />
            <span className="truncate font-mono">
              {visible ? personnel.phone : maskPhone(personnel.phone)}
            </span>
          </div>
        )}
        {personnel.email && (
          <div className="flex items-center gap-1.5">
            <Mail className="h-3 w-3 shrink-0 text-muted-foreground" />
            <span className="truncate">
              {visible ? personnel.email : maskEmail(personnel.email)}
            </span>
          </div>
        )}
        {!hasContact && <span className="text-muted-foreground">—</span>}
      </div>
      {hasContact && (
        <Button
          variant="ghost"
          size="icon"
          className="h-6 w-6 shrink-0"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide contact details' : 'Show contact details'}
          title={visible ? 'Hide contact details' : 'Show contact details'}
        >
          {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </Button>
      )}
    </div>
  )
}

const emptyForm = {
  employeeId: '',
  firstName: '',
  lastName: '',
  specialization: 'GENERAL' as Specialization,
  status: 'ACTIVE' as PersonnelStatus,
  phone: '',
  email: '',
  position: ''
}

export function PersonnelManagement() {
  const { data: session } = useSession()
  const queryClient = useQueryClient()

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [specializationFilter, setSpecializationFilter] = useState<string>('all')
  const [page, setPage] = useState(1)
  const [isAddOpen, setIsAddOpen] = useState(false)
  const [editingPersonnel, setEditingPersonnel] = useState<Personnel | null>(null)
  const [deletingPersonnel, setDeletingPersonnel] = useState<Personnel | null>(null)
  const [formData, setFormData] = useState(emptyForm)

  // Narrowing the roster makes page 3 of the old result meaningless, so any
  // filter change (including typing in the search box) returns to page 1.
  useEffect(() => {
    setPage(1)
  }, [statusFilter, specializationFilter, searchQuery])

  const { data, isLoading } = useQuery<RosterResponse>({
    queryKey: ['personnel', statusFilter, specializationFilter, searchQuery, page],
    queryFn: async () => {
      const params = new URLSearchParams()
      if (statusFilter !== 'all') params.set('status', statusFilter)
      if (specializationFilter !== 'all') params.set('specialization', specializationFilter)
      if (searchQuery) params.set('search', searchQuery)
      params.set('page', String(page))
      params.set('limit', String(PAGE_SIZE))
      const response = await fetch(`/api/personnel?${params.toString()}`, { credentials: 'include' })
      if (!response.ok) return { personnel: [] }
      return response.json()
    },
    enabled: !!session?.user,
    // Re-check every minute so a worker flips to "On Task" on their own when
    // a scheduled window opens, without the user having to reload the page.
    refetchInterval: 60_000
  })

  const personnel = data?.personnel || []
  const isAdmin = session?.user?.role === 'ADMIN'
  const isGSO = session?.user?.role === 'GSO_STAFF'
  const canChangeStatus = isAdmin || isGSO

  const createMutation = useMutation({
    mutationFn: async (payload: typeof formData) => {
      const response = await fetch('/api/personnel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Failed to add personnel')
      return result
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personnel'] })
      setIsAddOpen(false)
      setFormData(emptyForm)
      toast.success('Success', { description: 'Personnel added successfully' })
    },
    onError: (error: Error) => {
      toast.error('Error', { description: error.message })
    }
  })

  const updateMutation = useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: typeof formData }) => {
      const response = await fetch(`/api/personnel/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload)
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Failed to update personnel')
      return result
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personnel'] })
      setEditingPersonnel(null)
      setFormData(emptyForm)
      toast.success('Success', { description: 'Personnel updated successfully' })
    },
    onError: (error: Error) => {
      toast.error('Error', { description: error.message })
    }
  })

  const statusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: PersonnelStatus }) => {
      const response = await fetch(`/api/personnel/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ status })
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Failed to update status')
      return result
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personnel'] })
      toast.success('Success', { description: 'Status updated successfully' })
    },
    onError: (error: Error) => {
      toast.error('Error', { description: error.message })
    }
  })

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await fetch(`/api/personnel/${id}`, {
        method: 'DELETE',
        credentials: 'include'
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Failed to delete personnel')
      return result
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['personnel'] })
      setDeletingPersonnel(null)
      toast.success('Success', { description: 'Personnel deleted successfully' })
    },
    onError: (error: Error) => {
      toast.error('Error', { description: error.message })
    }
  })

  const openEdit = (p: Personnel) => {
    setEditingPersonnel(p)
    setFormData({
      employeeId: p.employeeId,
      firstName: p.firstName,
      lastName: p.lastName,
      specialization: p.specialization,
      status: p.status,
      phone: p.phone || '',
      email: p.email || '',
      position: p.position || ''
    })
  }

  const closeDialogs = () => {
    setIsAddOpen(false)
    setEditingPersonnel(null)
    setFormData(emptyForm)
  }

  const handleSubmit = () => {
    if (!formData.employeeId.trim() || !formData.firstName.trim() || !formData.lastName.trim()) {
      toast.error('Error', { description: 'Employee ID, first name, and last name are required' })
      return
    }
    if (editingPersonnel) {
      updateMutation.mutate({ id: editingPersonnel.id, payload: formData })
    } else {
      createMutation.mutate(formData)
    }
  }

  // The counters describe the whole filtered roster, not the current page, so
  // they come from the API. The local fallbacks only matter for an old response.
  const summary = data?.summary
  const totalPersonnel = summary?.total ?? personnel.length
  const availableNow =
    summary?.availableNow ?? personnel.filter((p) => p.isAvailable && !p.overdueTask).length
  const onTask =
    summary?.onTask ?? personnel.filter((p) => p.status === 'ACTIVE' && !!p.currentTask).length
  const onLeave = summary?.onLeave ?? personnel.filter((p) => p.status === 'ON_LEAVE').length

  const totalPages = Math.max(1, data?.pagination?.totalPages ?? 1)
  const currentPage = Math.min(data?.pagination?.page ?? page, totalPages)
  const pageLimit = data?.pagination?.limit ?? PAGE_SIZE
  const pageStart = (currentPage - 1) * pageLimit
  const firstRow = personnel.length === 0 ? 0 : pageStart + 1
  const lastRow = pageStart + personnel.length

  const isDialogOpen = isAddOpen || !!editingPersonnel
  const isSaving = createMutation.isPending || updateMutation.isPending

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <UserCog className="w-5 h-5" />
            Personnel Management
          </h2>
          <p className="text-sm text-muted-foreground">Manage maintenance workers and their assignments</p>
        </div>
        {isAdmin && (
          <Button onClick={() => setIsAddOpen(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Personnel
          </Button>
        )}
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Total Personnel</CardDescription>
            <CardTitle className="text-3xl">{totalPersonnel}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Available Now</CardDescription>
            <CardTitle className="text-3xl text-green-600">{availableNow}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>On Task</CardDescription>
            <CardTitle className="text-3xl text-blue-600">{onTask}</CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>On Leave</CardDescription>
            <CardTitle className="text-3xl text-yellow-600">{onLeave}</CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Tabs defaultValue="list" className="space-y-4">
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="list" className="flex-1 sm:flex-none">
            <List className="w-4 h-4 mr-2" />
            List
          </TabsTrigger>
          <TabsTrigger value="schedule" className="flex-1 sm:flex-none">
            <CalendarDays className="w-4 h-4 mr-2" />
            Schedule
          </TabsTrigger>
        </TabsList>

        <TabsContent value="list" className="space-y-4">
          {/* Filters */}
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or employee ID..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-44">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="ACTIVE">Active</SelectItem>
                <SelectItem value="ON_LEAVE">On Leave</SelectItem>
                <SelectItem value="INACTIVE">Inactive</SelectItem>
              </SelectContent>
            </Select>
            <Select value={specializationFilter} onValueChange={setSpecializationFilter}>
              <SelectTrigger className="w-full sm:w-52">
                <SelectValue placeholder="Specialization" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Specializations</SelectItem>
                {(Object.keys(specializationLabels) as Specialization[]).map((s) => (
                  <SelectItem key={s} value={s}>{specializationLabels[s]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Table */}
          <Card>
        <CardHeader>
          <CardTitle>Personnel List</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-8">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : personnel.length === 0 ? (
            <div className="text-center py-12">
              <UserCog className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground mb-4">No personnel found</p>
              {isAdmin && (
                <Button onClick={() => setIsAddOpen(true)}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Your First Personnel
                </Button>
              )}
            </div>
          ) : (
            <>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee ID</TableHead>
                    <TableHead>Name</TableHead>
                    {canChangeStatus && <TableHead>Contact</TableHead>}
                    <TableHead>Specialization</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Availability</TableHead>
                    <TableHead>Current/Upcoming Task</TableHead>
                    {isAdmin && <TableHead className="text-right">Actions</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {personnel.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-sm">{p.employeeId}</TableCell>
                      <TableCell>
                        <div className="font-medium">{p.fullName}</div>
                        {p.position && <div className="text-xs text-muted-foreground">{p.position}</div>}
                      </TableCell>
                      {canChangeStatus && (
                        <TableCell className="max-w-[13rem]">
                          <ContactCell personnel={p} />
                        </TableCell>
                      )}
                      <TableCell>
                        <Badge variant="outline">{specializationLabels[p.specialization]}</Badge>
                      </TableCell>
                      <TableCell>
                        {canChangeStatus ? (
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <button
                                type="button"
                                disabled={statusMutation.isPending && statusMutation.variables?.id === p.id}
                                className="disabled:opacity-50"
                              >
                                <Badge className={`${statusBadgeClass[p.status]} cursor-pointer hover:opacity-80`}>
                                  {statusMutation.isPending && statusMutation.variables?.id === p.id ? (
                                    <Loader2 className="w-3 h-3 mr-1 animate-spin" />
                                  ) : null}
                                  {statusLabels[p.status]}
                                </Badge>
                              </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start">
                              {(Object.keys(statusLabels) as PersonnelStatus[]).map((s) => (
                                <DropdownMenuItem
                                  key={s}
                                  disabled={s === p.status}
                                  onClick={() => statusMutation.mutate({ id: p.id, status: s })}
                                >
                                  {statusLabels[s]}
                                </DropdownMenuItem>
                              ))}
                            </DropdownMenuContent>
                          </DropdownMenu>
                        ) : (
                          <Badge className={statusBadgeClass[p.status]}>{statusLabels[p.status]}</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        {p.status !== 'ACTIVE' ? (
                          <Badge className="bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200">
                            <XCircle className="w-3 h-3 mr-1" />
                            Busy
                          </Badge>
                        ) : p.currentTask ? (
                          <Badge className="bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                            <Clock className="w-3 h-3 mr-1" />
                            On Task
                          </Badge>
                        ) : p.overdueTask ? (
                          <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200">
                            <AlertTriangle className="w-3 h-3 mr-1" />
                            Past Due
                          </Badge>
                        ) : (
                          <Badge className="bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                            <CheckCircle2 className="w-3 h-3 mr-1" />
                            Available
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-sm">
                        {p.currentTask ? (
                          <span>
                            {p.currentTask.report.ticketNumber} · until {format(new Date(p.currentTask.endTime), 'p')}
                          </span>
                        ) : p.overdueTask ? (
                          <span className="text-red-600 dark:text-red-400">
                            Overdue: {p.overdueTask.report.ticketNumber} · was due {format(new Date(p.overdueTask.endTime), 'p')}
                          </span>
                        ) : p.upcomingTask ? (
                          <span className="text-muted-foreground">
                            Next: {p.upcomingTask.report.ticketNumber} at {format(new Date(p.upcomingTask.startTime), 'PP p')}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      {isAdmin && (
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon">
                                <MoreHorizontal className="w-4 h-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onClick={() => openEdit(p)}>
                                <Pencil className="w-4 h-4 mr-2" />
                                Edit
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                className="text-destructive focus:text-destructive"
                                onClick={() => setDeletingPersonnel(p)}
                              >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Delete
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            <div className="mt-4 flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-muted-foreground">
                {totalPersonnel === 0
                  ? 'No personnel to show'
                  : `Showing ${firstRow}–${lastRow} of ${totalPersonnel}`}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage <= 1 || isLoading}
                >
                  Previous
                </Button>
                <span className="text-sm text-muted-foreground">
                  Page {currentPage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage >= totalPages || isLoading}
                >
                  Next
                </Button>
              </div>
            </div>
            </>
          )}
        </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule">
          <PersonnelScheduleCalendar />
        </TabsContent>
      </Tabs>

      {/* Add/Edit Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => !open && closeDialogs()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingPersonnel ? 'Edit Personnel' : 'Add New Personnel'}</DialogTitle>
            <DialogDescription>
              {editingPersonnel ? 'Update this personnel record.' : 'Add a new maintenance worker to the system.'}
            </DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-2 gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="employeeId">Employee ID *</Label>
              <Input
                id="employeeId"
                value={formData.employeeId}
                onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                placeholder="e.g., GSO-001"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="position">Position</Label>
              <Input
                id="position"
                value={formData.position}
                onChange={(e) => setFormData({ ...formData, position: e.target.value })}
                placeholder="e.g., Electrician"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="firstName">First Name *</Label>
              <Input
                id="firstName"
                value={formData.firstName}
                onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name *</Label>
              <Input
                id="lastName"
                value={formData.lastName}
                onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Specialization</Label>
              <Select
                value={formData.specialization}
                onValueChange={(v) => setFormData({ ...formData, specialization: v as Specialization })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(Object.keys(specializationLabels) as Specialization[]).map((s) => (
                    <SelectItem key={s} value={s}>{specializationLabels[s]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select
                value={formData.status}
                onValueChange={(v) => setFormData({ ...formData, status: v as PersonnelStatus })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ACTIVE">Active</SelectItem>
                  <SelectItem value="ON_LEAVE">On Leave</SelectItem>
                  <SelectItem value="INACTIVE">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="phone"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="pl-10"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="pl-10"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={closeDialogs}>Cancel</Button>
            <Button onClick={handleSubmit} disabled={isSaving}>
              {isSaving ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Saving...</>
              ) : editingPersonnel ? 'Update Personnel' : 'Add Personnel'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deletingPersonnel} onOpenChange={(open) => !open && setDeletingPersonnel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Personnel</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete <strong>{deletingPersonnel?.fullName}</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleteMutation.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              disabled={deleteMutation.isPending}
              onClick={() => deletingPersonnel && deleteMutation.mutate(deletingPersonnel.id)}
            >
              {deleteMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
