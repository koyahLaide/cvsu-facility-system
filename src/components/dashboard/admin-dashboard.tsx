'use client'

import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchAllReports } from '@/lib/fetch-all-reports'
import { useSession } from 'next-auth/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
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
  DialogTitle,
  DialogTrigger,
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
import { ReportsTable } from '@/components/reports/reports-table'
import { TicketDetailsModal } from '@/components/reports/ticket-details-modal'
import { CategorySelect, TicketManageFooter } from '@/components/reports/ticket-actions'
import { StatCard } from '@/components/dashboard/stat-card'
import { AppShell, type NavItem } from '@/components/layout/app-shell'
import { PersonnelManagement } from '@/components/personnel/personnel-management'
import { AnalyticsCharts } from '@/components/dashboard/analytics-charts'
import { AuditLogPanel } from '@/components/dashboard/audit-log'
import {
  Building2,
  CheckCircle2,
  FileText,
  Settings,
  BarChart3,
  Loader2,
  Plus,
  Users,
  UserCog,
  History
} from 'lucide-react'
import { toast } from 'sonner'
import { ReportType } from '@/types/report'

interface Department {
  id: string
  name: string
  code: string
  location?: string | null
  description?: string | null
}

interface UserAccount {
  id: string
  name: string
  email: string
  role: 'STUDENT' | 'FACULTY' | 'GSO_STAFF' | 'ADMIN'
  isActive: boolean
  createdAt: string
  studentId?: string | null
  employeeId?: string | null
  department?: { name: string } | null
}

const ROLE_LABELS: Record<UserAccount['role'], string> = {
  STUDENT: 'Student',
  FACULTY: 'Faculty',
  GSO_STAFF: 'GSO Personnel',
  ADMIN: 'GSO Admin'
}

const NAV: NavItem[] = [
  { id: 'overview', label: 'Dashboard', icon: BarChart3 },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'departments', label: 'Colleges / Offices', icon: Building2 },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'personnel', label: 'Personnel', icon: UserCog },
  { id: 'audit', label: 'Audit Log', icon: History },
  { id: 'settings', label: 'Settings', icon: Settings }
]

export function AdminDashboard() {
  const { data: session, status } = useSession()
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedReport, setSelectedReport] = useState<ReportType | null>(null)
  const [isAddDeptOpen, setIsAddDeptOpen] = useState(false)
  const [isAddUserOpen, setIsAddUserOpen] = useState(false)
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'GSO_STAFF' as 'GSO_STAFF' | 'ADMIN' })
  const [userRoleFilter, setUserRoleFilter] = useState<'ALL' | 'STUDENT' | 'FACULTY' | 'GSO_STAFF' | 'ADMIN'>('ALL')
  const [pendingRoleChange, setPendingRoleChange] = useState<UserAccount | null>(null)
  const [newDept, setNewDept] = useState({
    name: '',
    code: '',
    location: '',
    description: ''
  })

  // Fetch all reports
  const { data: reports = [], isLoading, refetch } = useQuery<ReportType[]>({
    queryKey: ['reports'],
    queryFn: () => fetchAllReports().catch(() => []),
    enabled: !!session?.user
  })

  // Fetch statistics
  const { data: stats } = useQuery({
    queryKey: ['statistics'],
    queryFn: async () => {
      const response = await fetch('/api/statistics', {
        credentials: 'include'
      })
      if (!response.ok) return null
      return response.json()
    },
    enabled: !!session?.user
  })

  // Fetch departments
  const { data: departments = [], isLoading: departmentsLoading } = useQuery<Department[]>({
    queryKey: ['departments'],
    queryFn: async () => {
      const response = await fetch('/api/departments', {
        credentials: 'include'
      })
      const data = await response.json()
      if (!response.ok) {
        return []
      }
      if (!Array.isArray(data)) {
        console.error('Departments API returned non-array:', data)
        return []
      }
      return data
    },
    enabled: !!session?.user
  })

  // Add department mutation
  const addDepartmentMutation = useMutation({
    mutationFn: async (data: typeof newDept) => {
      const response = await fetch('/api/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      })
      
      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Failed to add college or office')
      }
      
      return response.json()
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] })
      setIsAddDeptOpen(false)
      setNewDept({ name: '', code: '', location: '', description: '' })
      toast.success('Success', { description: 'College or office added successfully' })
    },
    onError: (error: Error) => {
      toast.error('Error', { description: error.message })
    }
  })

  // All users query (Students, Faculty, GSO Staff, Admins)
  const { data: allUsers = [], isLoading: usersLoading, refetch: refetchUsers } = useQuery<UserAccount[]>({
    queryKey: ['all-users'],
    queryFn: async () => {
      const response = await fetch('/api/admin/users', { credentials: 'include' })
      if (!response.ok) return []
      return response.json()
    },
    enabled: !!session?.user && session.user.role === 'ADMIN'
  })

  const filteredUsers = userRoleFilter === 'ALL'
    ? allUsers
    : allUsers.filter((u) => u.role === userRoleFilter)

  const createUserMutation = useMutation({
    mutationFn: async (data: typeof newUser) => {
      const response = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data)
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Failed to create user')
      return result
    },
    onSuccess: () => {
      refetchUsers()
      setIsAddUserOpen(false)
      setNewUser({ name: '', email: '', password: '', role: 'GSO_STAFF' })
      toast.success('Success', { description: 'GSO account created successfully' })
    },
    onError: (error: Error) => {
      toast.error('Error', { description: error.message })
    }
  })

  const changeRoleMutation = useMutation({
    mutationFn: async ({ id, role }: { id: string; role: 'GSO_STAFF' | 'ADMIN' }) => {
      const response = await fetch(`/api/admin/users?id=${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ role })
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Failed to change role')
      return result
    },
    onSuccess: (_result, variables) => {
      setPendingRoleChange(null)
      refetchUsers()
      toast.success('Success', {
        description: variables.role === 'ADMIN'
          ? 'Promoted to GSO Admin'
          : 'Demoted to GSO Personnel'
      })
    },
    onError: (error: Error) => {
      toast.error('Error', { description: error.message })
    }
  })

  const deactivateUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const response = await fetch(`/api/admin/users?id=${userId}`, {
        method: 'DELETE',
        credentials: 'include'
      })
      if (!response.ok) throw new Error('Failed to deactivate')
      return response.json()
    },
    onSuccess: () => {
      refetchUsers()
      toast.success('Success', { description: 'Account deactivated' })
    },
    onError: (error: Error) => {
      toast.error('Error', { description: error.message })
    }
  })

  const reactivateUserMutation = useMutation({
    mutationFn: async (userId: string) => {
      const response = await fetch(`/api/admin/users?id=${userId}`, {
        method: 'PATCH',
        credentials: 'include'
      })
      if (!response.ok) throw new Error('Failed to reactivate')
      return response.json()
    },
    onSuccess: () => {
      refetchUsers()
      toast.success('Success', { description: 'Account reactivated' })
    },
    onError: (error: Error) => {
      toast.error('Error', { description: error.message })
    }
  })

  const handleAddDepartment = () => {
    if (!newDept.name.trim() || !newDept.code.trim()) {
      toast.error('Error', { description: 'College or office name and code are required' })
      return
    }
    addDepartmentMutation.mutate(newDept)
  }

  // Handler for viewing report details
  const handleViewReport = (report: ReportType) => {
    setSelectedReport(report)
  }

  // Category and status update in place so the next action is one click away;
  // assignment closes the modal because the schedule changes below the fold.
  // The overview cards read /api/statistics, so ticket changes must invalidate
  // it too — otherwise "Resolved this month" keeps showing the pre-change count.
  const refreshAfterChange = () => {
    refetch()
    queryClient.invalidateQueries({ queryKey: ['statistics'] })
  }

  const handleCategoryChanged = (category: string) => {
    setSelectedReport((current) =>
      current ? { ...current, category: category as ReportType['category'] } : current
    )
    refreshAfterChange()
  }

  const handleStatusChanged = (status: ReportType['status']) => {
    setSelectedReport((current) => (current ? { ...current, status } : current))
    refreshAfterChange()
  }

  const handleAssigned = () => {
    setSelectedReport(null)
    refreshAfterChange()
  }

  return (
    <AppShell
      nav={NAV}
      active={activeTab}
      onSelect={(id) => setActiveTab(id)}
      title="Admin Dashboard"
      subtitle={`System Administrator · ${session?.user?.name ?? 'Admin'}`}
    >
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">


          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard
                label="Total Reports"
                value={stats?.totalReports || 0}
                caption="All time"
                icon={FileText}
                loading={isLoading}
              />

              <StatCard
                label="Colleges / Offices"
                value={departments.length}
                caption="Active"
                icon={Building2}
                loading={isLoading}
              />

              <StatCard
                label="This Week"
                value={stats?.recentReports || 0}
                caption="New reports"
                icon={BarChart3}
                tone="pending"
                loading={isLoading}
              />

              <StatCard
                label="Resolved"
                value={stats?.resolvedThisMonth || 0}
                caption="This month"
                icon={CheckCircle2}
                tone="resolved"
                loading={isLoading}
              />
            </div>

            {/* Charts */}
            {stats ? (
              <AnalyticsCharts statistics={stats} showStatTiles={false} />
            ) : (
              <div className="flex justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            )}
          </TabsContent>

          {/* Reports Tab */}
          <TabsContent value="reports" className="space-y-4">
            <ReportsTable reports={reports} onView={handleViewReport} />
          </TabsContent>

          {/* Departments Tab */}
          <TabsContent value="departments" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex justify-between items-center">
                  <div>
                    <CardTitle>Colleges / Offices</CardTitle>
                    <CardDescription>Manage colleges and offices across the campus</CardDescription>
                  </div>
                  <Dialog open={isAddDeptOpen} onOpenChange={setIsAddDeptOpen}>
                    <DialogTrigger asChild>
                      <Button>
                        <Plus className="w-4 h-4 mr-2" />
                        Add College / Office
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add New College or Office</DialogTitle>
                        <DialogDescription>
                          Create a new college or office in the system.
                        </DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="dept-name">College / Office Name *</Label>
                          <Input
                            id="dept-name"
                            placeholder="e.g., College of Engineering or Property Office"
                            value={newDept.name}
                            onChange={(e) => setNewDept({ ...newDept, name: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="dept-code">College / Office Code *</Label>
                          <Input
                            id="dept-code"
                            placeholder="e.g., COE"
                            value={newDept.code}
                            onChange={(e) => setNewDept({ ...newDept, code: e.target.value.toUpperCase() })}
                            maxLength={10}
                          />
                          <p className="text-xs text-muted-foreground">Maximum 10 characters</p>
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="dept-location">Location</Label>
                          <Input
                            id="dept-location"
                            placeholder="e.g., Building A, 2nd Floor"
                            value={newDept.location}
                            onChange={(e) => setNewDept({ ...newDept, location: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="dept-desc">Description</Label>
                          <Input
                            id="dept-desc"
                            placeholder="Brief description of the college or office"
                            value={newDept.description}
                            onChange={(e) => setNewDept({ ...newDept, description: e.target.value })}
                          />
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setIsAddDeptOpen(false)}>
                          Cancel
                        </Button>
                        <Button 
                          onClick={handleAddDepartment}
                          disabled={addDepartmentMutation.isPending}
                        >
                          {addDepartmentMutation.isPending ? (
                            <>
                              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                              Adding...
                            </>
                          ) : (
                            'Add College / Office'
                          )}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
              </CardHeader>
              <CardContent>
                {departmentsLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : (departments || []).length === 0 ? (
                  <div className="text-center py-8">
                    <Building2 className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No colleges or offices found. Add your first one.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {(departments || []).map((dept: Department) => (
                      <div key={dept.id} className="flex justify-between items-center p-4 border rounded-lg">
                        <div>
                          <h4 className="font-semibold">{dept.name}</h4>
                          <p className="text-sm text-muted-foreground">
                            {dept.code} • {dept.location || 'No location'}
                          </p>
                          {dept.description && (
                            <p className="text-sm text-muted-foreground mt-1">{dept.description}</p>
                          )}
                        </div>
                        <Badge variant="secondary">
                          {(reports || []).filter((r: ReportType) => r.departmentId === dept.id).length} reports
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                  <div>
                    <CardTitle>User Accounts</CardTitle>
                    <CardDescription>View and manage students, faculty, GSO staff, and admin accounts</CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Select value={userRoleFilter} onValueChange={(v) => setUserRoleFilter(v as typeof userRoleFilter)}>
                      <SelectTrigger className="w-40">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="ALL">All Roles</SelectItem>
                        <SelectItem value="STUDENT">Students</SelectItem>
                        <SelectItem value="FACULTY">Faculty</SelectItem>
                        <SelectItem value="GSO_STAFF">GSO Personnel</SelectItem>
                        <SelectItem value="ADMIN">GSO Admin</SelectItem>
                      </SelectContent>
                    </Select>
                  <Dialog open={isAddUserOpen} onOpenChange={setIsAddUserOpen}>
                    <DialogTrigger asChild>
                      <Button>
                        <Plus className="w-4 h-4 mr-2" />
                        Add GSO Account
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Create GSO Account</DialogTitle>
                        <DialogDescription>Create a new account for GSO personnel.</DialogDescription>
                      </DialogHeader>
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="user-name">Full Name *</Label>
                          <Input
                            id="user-name"
                            placeholder="e.g., Juan dela Cruz"
                            value={newUser.name}
                            onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="user-email">Email *</Label>
                          <Input
                            id="user-email"
                            type="email"
                            placeholder="e.g., gso.staff@cvsu.edu.ph"
                            value={newUser.email}
                            onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="user-password">Password *</Label>
                          <Input
                            id="user-password"
                            type="password"
                            placeholder="Minimum 8 characters"
                            value={newUser.password}
                            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor="user-role">Role *</Label>
                          <Select
                            value={newUser.role}
                            onValueChange={(v) => setNewUser({ ...newUser, role: v as 'GSO_STAFF' | 'ADMIN' })}
                          >
                            <SelectTrigger id="user-role">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="GSO_STAFF">GSO Personnel</SelectItem>
                              <SelectItem value="ADMIN">GSO Admin</SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                      <DialogFooter>
                        <Button variant="outline" onClick={() => setIsAddUserOpen(false)}>Cancel</Button>
                        <Button
                          onClick={() => createUserMutation.mutate(newUser)}
                          disabled={!newUser.name || !newUser.email || !newUser.password || createUserMutation.isPending}
                        >
                          {createUserMutation.isPending ? (
                            <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Creating...</>
                          ) : 'Create Account'}
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {usersLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredUsers.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">No accounts found.</div>
                ) : (
                  <div className="space-y-3">
                    {filteredUsers.map((user) => (
                      <div key={user.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div>
                          <p className="font-semibold">{user.name}</p>
                          <p className="text-sm text-muted-foreground">{user.email}</p>
                          {(user.studentId || user.employeeId || user.department?.name) && (
                            <p className="text-xs text-muted-foreground">
                              {[
                                user.studentId && `Student ID: ${user.studentId}`,
                                user.employeeId && `Employee ID: ${user.employeeId}`,
                                user.department?.name
                              ].filter(Boolean).join(' • ')}
                            </p>
                          )}
                          <div className="flex gap-2 mt-1">
                            <Badge variant={user.role === 'ADMIN' ? 'default' : 'secondary'}>
                              {ROLE_LABELS[user.role]}
                            </Badge>
                            <Badge variant={user.isActive ? 'outline' : 'destructive'}>
                              {user.isActive ? 'Active' : 'Inactive'}
                            </Badge>
                          </div>
                        </div>
                        {user.id !== session?.user?.id && (
                          <div className="flex items-center gap-2">
                            {user.isActive && (user.role === 'GSO_STAFF' || user.role === 'ADMIN') && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setPendingRoleChange(user)}
                                disabled={changeRoleMutation.isPending}
                              >
                                {user.role === 'ADMIN' ? 'Make GSO personnel' : 'Make admin'}
                              </Button>
                            )}
                            {user.isActive ? (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => deactivateUserMutation.mutate(user.id)}
                                disabled={deactivateUserMutation.isPending}
                              >
                                Deactivate
                              </Button>
                            ) : (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => reactivateUserMutation.mutate(user.id)}
                                disabled={reactivateUserMutation.isPending}
                              >
                                Reactivate
                              </Button>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <AlertDialog
            open={!!pendingRoleChange}
            onOpenChange={(open) => {
              if (!open) setPendingRoleChange(null)
            }}
          >
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {pendingRoleChange?.role === 'ADMIN' ? 'Demote to GSO personnel?' : 'Promote to GSO admin?'}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {pendingRoleChange?.role === 'ADMIN'
                    ? `${pendingRoleChange?.name} will immediately lose access to user management, colleges/offices, personnel assignment, the audit log and settings, and return to the GSO workflow dashboard.`
                    : `${pendingRoleChange?.name} will gain access to user management, colleges/offices, personnel assignment, the audit log and settings as a GSO admin.`}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel disabled={changeRoleMutation.isPending}>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  onClick={(event) => {
                    // Keep the dialog open until the request settles so a
                    // rejected change (last admin, self-edit) stays visible.
                    event.preventDefault()
                    if (pendingRoleChange) {
                      changeRoleMutation.mutate({
                        id: pendingRoleChange.id,
                        role: pendingRoleChange.role === 'ADMIN' ? 'GSO_STAFF' : 'ADMIN'
                      })
                    }
                  }}
                  disabled={changeRoleMutation.isPending}
                >
                  {changeRoleMutation.isPending ? 'Saving...' : 'Confirm'}
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>

          {/* Personnel Tab */}
          <TabsContent value="personnel" className="space-y-4">
            <PersonnelManagement />
          </TabsContent>

          {/* Audit Log Tab */}
          <TabsContent value="audit" className="space-y-4">
            <AuditLogPanel />
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="w-5 h-5" />
                  System Settings
                </CardTitle>
                <CardDescription>Configure system preferences</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label>Default Priority</Label>
                    <Select defaultValue="MEDIUM">
                      <SelectTrigger className="w-48">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="LOW">Low</SelectItem>
                        <SelectItem value="MEDIUM">Medium</SelectItem>
                        <SelectItem value="HIGH">High</SelectItem>
                        <SelectItem value="URGENT">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <Label>System Status</Label>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-green-500">Online</Badge>
                      <span className="text-sm text-muted-foreground">
                        All systems operational
                      </span>
                    </div>
                  </div>

                  <Separator />

                  <div className="space-y-2">
                    <Label>Test Accounts</Label>
                    <div className="text-sm text-muted-foreground space-y-1">
                      <p>Student: student1@cvsu.edu.ph / password123</p>
                      <p>Faculty: faculty@cvsu.edu.ph / password123</p>
                      <p>GSO: gso@cvsu.edu.ph / password123</p>
                      <p>Admin: admin@cvsu.edu.ph / password123</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

      <TicketDetailsModal
        report={selectedReport}
        open={!!selectedReport}
        onOpenChange={(open) => !open && setSelectedReport(null)}
        categoryControl={
          selectedReport ? (
            <CategorySelect report={selectedReport} onSaved={handleCategoryChanged} />
          ) : undefined
        }
        actions={
          selectedReport ? (
            <TicketManageFooter
              report={selectedReport}
              onStatusChanged={handleStatusChanged}
              onAssigned={handleAssigned}
            />
          ) : undefined
        }
      />
    </AppShell>
  )
}
