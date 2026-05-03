'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSession } from 'next-auth/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { ReportCard } from '@/components/reports/report-card'
import { ReportDetail } from '@/components/reports/report-detail'
import {
  FileText,
  Clock,
  CheckCircle,
  ArrowDownToLine,
  Wrench,
  AlertTriangle,
  Loader2,
  Search,
  BarChart3
} from 'lucide-react'

// Define types locally for client-side use
type ReportStatus = 'SUBMITTED' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'RESOLVED' | 'REJECTED' | 'CLOSED'
type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
type Category = 'ELECTRICAL' | 'PLUMBING' | 'STRUCTURAL' | 'CLEANING' | 'LANDSCAPING' | 'HVAC' | 'SAFETY' | 'OBSTRUCTION' | 'FURNITURE' | 'EQUIPMENT' | 'OTHER'

// Full report interface matching API response
interface ReportWithRelations {
  id: string
  ticketNumber: string
  title: string
  description: string
  category: Category
  priority: Priority
  status: ReportStatus
  isAnonymous: boolean
  building?: string | null
  room?: string | null
  floor?: string | null
  specificLocation?: string | null
  createdAt: string
  resolvedAt?: string | null
  department: { id: string; name: string; code: string }
  reporter?: { id: string; name: string; email: string } | null
  assignedTo?: { id: string; name: string } | null
  statusHistory?: Array<{
    id: string
    status: ReportStatus
    notes?: string | null
    createdAt: string
    changedBy: { id: string; name: string; role: string }
  }>
  comments?: Array<{
    id: string
    content: string
    isInternal: boolean
    createdAt: string
    author: { id: string; name: string; role: string }
  }>
  feedback?: {
    id: string
    rating: number
    responseTime: number
    serviceQuality: number
    comment?: string | null
    createdAt: string
  } | null
}

export function GSODashboard() {
  const { data: session } = useSession()
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedReport, setSelectedReport] = useState<ReportWithRelations | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')

  // Fetch all reports
  const { data: reports = [], isLoading, refetch, error } = useQuery({
    queryKey: ['reports'],
    queryFn: async () => {
      console.log('[GSO Dashboard] Fetching reports...')
      const response = await fetch('/api/reports')
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}))
        console.error('[GSO Dashboard] Failed to fetch reports:', response.status, errorData)
        throw new Error('Failed to fetch reports')
      }
      const data = await response.json()
      console.log('[GSO Dashboard] Fetched reports:', data.length, data)
      return data
    },
    enabled: !!session?.user
  })

  // Fetch statistics
  const { data: stats } = useQuery({
    queryKey: ['statistics'],
    queryFn: async () => {
      const response = await fetch('/api/statistics')
      return response.json()
    },
    enabled: !!session?.user
  })

  // Filter reports by status - Reports go DIRECTLY to GSO now
  const newReports = reports.filter((r: ReportWithRelations) => r.status === 'SUBMITTED')
  const acknowledged = reports.filter((r: ReportWithRelations) => r.status === 'ACKNOWLEDGED')
  const inProgress = reports.filter((r: ReportWithRelations) => r.status === 'IN_PROGRESS')
  const urgentReports = reports.filter((r: ReportWithRelations) => r.priority === 'URGENT')
  const resolvedReports = reports.filter((r: ReportWithRelations) => r.status === 'RESOLVED')

  // Debug log
  console.log('[GSO Dashboard] Reports by status:', {
    total: reports.length,
    newReports: newReports.length,
    acknowledged: acknowledged.length,
    inProgress: inProgress.length,
    resolved: resolvedReports.length
  })

  // Apply filters
  let filteredReports = reports
  if (searchQuery) {
    filteredReports = filteredReports.filter((r: ReportWithRelations) =>
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.ticketNumber.toLowerCase().includes(searchQuery.toLowerCase())
    )
  }
  if (statusFilter !== 'all') {
    filteredReports = filteredReports.filter((r: ReportWithRelations) => r.status === statusFilter)
  }
  if (categoryFilter !== 'all') {
    filteredReports = filteredReports.filter((r: ReportWithRelations) => r.category === categoryFilter)
  }

  const categories = [
    { value: 'ELECTRICAL', label: 'Electrical' },
    { value: 'PLUMBING', label: 'Plumbing' },
    { value: 'STRUCTURAL', label: 'Structural' },
    { value: 'CLEANING', label: 'Cleaning' },
    { value: 'LANDSCAPING', label: 'Landscaping' },
    { value: 'HVAC', label: 'HVAC' },
    { value: 'SAFETY', label: 'Safety' },
    { value: 'OBSTRUCTION', label: 'Obstruction' },
    { value: 'FURNITURE', label: 'Furniture' },
    { value: 'EQUIPMENT', label: 'Equipment' },
    { value: 'OTHER', label: 'Other' }
  ]

  // Handle viewing report details
  const handleViewReport = (report: ReportWithRelations) => {
    console.log('[GSO Dashboard] Opening report:', report.ticketNumber, report.id)
    setSelectedReport(report)
  }

  // Handle closing report details and refreshing
  const handleCloseDetail = (open: boolean) => {
    if (!open) {
      setSelectedReport(null)
      // Refetch reports to get updated data
      refetch()
    }
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold">GSO Dashboard</h1>
              <p className="text-muted-foreground">
                General Services Office • {session?.user?.name}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative w-full sm:w-48">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-36">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="SUBMITTED">New (Submitted)</SelectItem>
                  <SelectItem value="ACKNOWLEDGED">Acknowledged</SelectItem>
                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                  <SelectItem value="RESOLVED">Resolved</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                  <SelectItem value="CLOSED">Closed</SelectItem>
                </SelectContent>
              </Select>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="queue">
              New Requests
              {newReports.length > 0 && (
                <Badge variant="destructive" className="ml-2">{newReports.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Alert for Urgent Reports */}
            {urgentReports.length > 0 && (
              <Card className="border-red-200 bg-red-50 dark:bg-red-950">
                <CardContent className="flex items-center gap-4 py-4">
                  <AlertTriangle className="w-8 h-8 text-red-500" />
                  <div>
                    <h3 className="font-semibold text-red-800 dark:text-red-200">Urgent Reports</h3>
                    <p className="text-red-700 dark:text-red-300">{urgentReports.length} urgent report(s) need immediate attention</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Total Reports</CardDescription>
                  <CardTitle className="text-3xl">{stats?.totalReports || reports.length}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center text-sm text-muted-foreground">
                    <FileText className="w-4 h-4 mr-1" />
                    All time
                  </div>
                </CardContent>
              </Card>

              <Card className="border-l-4 border-l-orange-500">
                <CardHeader className="pb-2">
                  <CardDescription>New Requests</CardDescription>
                  <CardTitle className="text-3xl">{newReports.length}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center text-sm text-muted-foreground">
                    <ArrowDownToLine className="w-4 h-4 mr-1" />
                    Waiting for action
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>In Progress</CardDescription>
                  <CardTitle className="text-3xl">{inProgress.length + acknowledged.length}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center text-sm text-muted-foreground">
                    <Wrench className="w-4 h-4 mr-1" />
                    Being worked on
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Resolved</CardDescription>
                  <CardTitle className="text-3xl">{resolvedReports.length}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center text-sm text-muted-foreground">
                    <CheckCircle className="w-4 h-4 mr-1 text-green-500" />
                    This month: {stats?.resolvedThisMonth || 0}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Recent Reports List in Overview */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Reports</CardTitle>
                <CardDescription>Click on a report to view details and update status</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : reports.length === 0 ? (
                  <div className="text-center py-8">
                    <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No reports yet</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {reports.slice(0, 10).map((report: ReportWithRelations) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        onViewDetails={handleViewReport}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Reports by Department */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Reports by Department</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {stats?.reportsByDepartment?.slice(0, 6).map((dept: { department: string; count: number }) => (
                      <div key={dept.department} className="flex justify-between items-center">
                        <span className="text-sm">{dept.department}</span>
                        <Badge variant="secondary">{dept.count}</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Reports by Status</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {Object.entries(stats?.reportsByStatus || {}).map(([status, count]) => (
                      <div key={status} className="flex justify-between items-center">
                        <span className="text-sm">{status.replace(/_/g, ' ')}</span>
                        <Badge variant="secondary">{count as number}</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Queue Tab - New Requests directly from students/faculty */}
          <TabsContent value="queue" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>New Maintenance Requests</CardTitle>
                <CardDescription>Reports submitted by students and faculty - requires your acknowledgment</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : newReports.length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle className="w-12 h-12 mx-auto text-green-500 mb-4" />
                    <p className="text-muted-foreground">No new requests! All caught up!</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {newReports.map((report: ReportWithRelations) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        onViewDetails={handleViewReport}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Active Tab */}
          <TabsContent value="active" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Active Jobs</CardTitle>
                <CardDescription>Acknowledged and In Progress reports</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : (acknowledged.length + inProgress.length) === 0 ? (
                  <div className="text-center py-8">
                    <Wrench className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No active jobs</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {[...inProgress, ...acknowledged].map((report: ReportWithRelations) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        onViewDetails={handleViewReport}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5" />
                    Performance Metrics
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Avg Resolution Time</span>
                    <span className="font-semibold">
                      {stats?.avgResolutionTime ? `${Math.round(stats.avgResolutionTime / 24)} days` : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Reports This Week</span>
                    <span className="font-semibold">{stats?.recentReports || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Resolved This Month</span>
                    <span className="font-semibold">{stats?.resolvedThisMonth || 0}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Reports by Category</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-2">
                    {Object.entries(stats?.reportsByCategory || {}).map(([category, count]) => (
                      <div key={category} className="flex justify-between items-center">
                        <span className="text-sm">{category}</span>
                        <Badge variant="secondary">{count as number}</Badge>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
        </Tabs>
      </main>

      {/* Report Detail Dialog */}
      <ReportDetail
        report={selectedReport}
        open={!!selectedReport}
        onOpenChange={handleCloseDetail}
      />

      {/* Error Display */}
      {error && (
        <div className="fixed bottom-4 right-4 bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded z-50">
          <p className="font-bold">Error loading reports</p>
          <p className="text-sm">{String(error)}</p>
        </div>
      )}
    </div>
  )
}